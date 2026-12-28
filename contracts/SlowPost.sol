// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SlowPost: pen pals, the slow way.
/// @notice Holds postcards, pen-pal bonds and pointers to encrypted letters.
///         It never sees a letter's text, holds no tokens and takes no payments.
/// @dev Compile with evmVersion "paris" (no PUSH0).
contract SlowPost {
    struct Card { bytes32 pubKey; string cid; bool listed; }
    struct Letter { address from; address to; string cid; uint64 sentAt; uint64 arrivesAt; }
    struct Person { address who; uint8 state; uint64 askedAt; string line; }

    /// bond values. "Low" is the numerically smaller address of the pair.
    uint8 private constant NONE = 0;
    uint8 private constant ASKED_BY_LOW = 1;
    uint8 private constant ASKED_BY_HIGH = 2;
    uint8 private constant PEN_PALS = 3;

    uint8 public constant MAX_OPEN_ASKS = 5;
    uint64 public constant ASK_LIFETIME = 14 days;
    uint256 public constant MAX_LINE = 140;
    uint256 public constant MAX_CID = 100;

    address public immutable curator;

    mapping(address => Card) public cards;
    mapping(bytes32 => uint8) public bond;
    mapping(address => mapping(address => bool)) public blocked;
    Letter[] public letters;
    mapping(address => uint8) public openAsks;
    /// Set by the curator. A removed card can't be pinned again.
    mapping(address => bool) public removed;
    uint256 public penPals;

    mapping(bytes32 => uint64) private _askedAt;
    mapping(bytes32 => string) private _line;
    mapping(address => address[]) private _asks; // open asks per sender, at most 5
    mapping(address => address[]) private _people; // everyone ever asked or asked by
    mapping(bytes32 => bool) private _met;
    mapping(address => uint256[]) private _lettersOf;
    address[] private _rack;
    mapping(address => bool) private _onRack;

    event Pinned(address indexed who, bytes32 pubKey, string cid);
    event Asked(address indexed from, address indexed to);
    event Accepted(address indexed from, address indexed to);
    event Posted(uint256 indexed id, address indexed from, address indexed to, uint64 arrivesAt);

    error NoCard();
    error BadCard();
    error Removed();
    error NotAllowed();
    error AlreadyAsked();
    error AlreadyPenPals();
    error TooManyAsks();
    error NothingToAccept();
    error NotPenPals();
    error BadLine();
    error BadLetter();
    error NotCurator();

    constructor() { curator = msg.sender; }

    // ------------------------------------------------------------- postcards

    function pin(bytes32 pubKey, string calldata cid) external {
        if (removed[msg.sender]) revert Removed();
        uint256 n = bytes(cid).length;
        if (pubKey == bytes32(0) || n == 0 || n > MAX_CID) revert BadCard();
        cards[msg.sender] = Card(pubKey, cid, true);
        if (!_onRack[msg.sender]) { _onRack[msg.sender] = true; _rack.push(msg.sender); }
        emit Pinned(msg.sender, pubKey, cid);
    }

    /// Leaves the rack. Existing pen pals can still write: the key stays.
    function unpin() external { cards[msg.sender].listed = false; }

    // -------------------------------------------------------------- requests

    function ask(address to, string calldata line) external {
        if (to == msg.sender) revert NotAllowed();
        if (!cards[msg.sender].listed || !cards[to].listed) revert NoCard();
        if (blocked[to][msg.sender] || blocked[msg.sender][to]) revert NotAllowed();
        uint256 n = bytes(line).length;
        if (n == 0 || n > MAX_LINE) revert BadLine();

        _dropFaded(msg.sender);

        bytes32 k = pairKey(msg.sender, to);
        uint8 b = bond[k];
        if (b == PEN_PALS) revert AlreadyPenPals();
        if (b == _askedBy(msg.sender, to)) revert AlreadyAsked();
        if (b != NONE) {
            // They already asked us. If that is still fresh, two asks make a yes.
            if (!_faded(k)) { _accept(to, msg.sender, k); return; }
            _closeAsk(to, msg.sender, k);
        }
        if (openAsks[msg.sender] >= MAX_OPEN_ASKS) revert TooManyAsks();

        bond[k] = _askedBy(msg.sender, to);
        _askedAt[k] = uint64(block.timestamp);
        _line[k] = line;
        _asks[msg.sender].push(to);
        openAsks[msg.sender]++;
        if (!_met[k]) { _met[k] = true; _people[msg.sender].push(to); _people[to].push(msg.sender); }
        emit Asked(msg.sender, to);
    }

    function accept(address from) external {
        bytes32 k = pairKey(msg.sender, from);
        if (bond[k] != _askedBy(from, msg.sender) || _faded(k)) revert NothingToAccept();
        _accept(from, msg.sender, k);
    }

    function withdraw(address to) external {
        bytes32 k = pairKey(msg.sender, to);
        if (bond[k] != _askedBy(msg.sender, to)) revert NotAllowed();
        _closeAsk(msg.sender, to, k);
    }

    // --------------------------------------------------------------- letters

    /// @param stamp 0 = Swift (1 day), 1 = Bicycle (3 days), 2 = Snail (7 days)
    function post(address to, string calldata cid, uint8 stamp) external returns (uint256 id) {
        if (!isPenPal(msg.sender, to)) revert NotPenPals();
        if (blocked[to][msg.sender] || blocked[msg.sender][to]) revert NotAllowed();
        uint256 n = bytes(cid).length;
        if (stamp > 2 || n == 0 || n > MAX_CID) revert BadLetter();
        uint64 nowAt = uint64(block.timestamp);
        uint64 arrivesAt = nowAt + (stamp == 0 ? 1 days : stamp == 1 ? 3 days : 7 days);
        id = letters.length;
        letters.push(Letter(msg.sender, to, cid, nowAt, arrivesAt));
        _lettersOf[msg.sender].push(id);
        _lettersOf[to].push(id);
        emit Posted(id, msg.sender, to, arrivesAt);
    }

    // ---------------------------------------------------------------- safety

    /// Ends the bond and any open ask at once. Emits nothing.
    function blockUser(address who) external {
        if (who == msg.sender) revert NotAllowed();
        blocked[msg.sender][who] = true;
        bytes32 k = pairKey(msg.sender, who);
        uint8 b = bond[k];
        if (b == PEN_PALS) { bond[k] = NONE; penPals--; }
        else if (b == _askedBy(msg.sender, who)) _closeAsk(msg.sender, who, k);
        else if (b != NONE) _closeAsk(who, msg.sender, k);
    }

    /// Undoes a block. The bond does not come back: someone has to ask again.
    function unblockUser(address who) external { blocked[msg.sender][who] = false; }

    function delist(address who) external {
        if (msg.sender != curator) revert NotCurator();
        removed[who] = true;
        cards[who].listed = false;
    }

    function restore(address who) external {
        if (msg.sender != curator) revert NotCurator();
        removed[who] = false;
    }

    // ----------------------------------------------------------------- views

    function isPenPal(address a, address b) public view returns (bool) {
        return bond[pairKey(a, b)] == PEN_PALS;
    }

    function lettersOf(address who) external view returns (uint256[] memory) { return _lettersOf[who]; }

    function getLetters(uint256[] calldata ids) external view returns (Letter[] memory out) {
        out = new Letter[](ids.length);
        for (uint256 i; i < ids.length; i++) out[i] = letters[ids[i]];
    }

    /// Newest first. Skips unpinned cards, so a page can be shorter than `limit`.
    function rack(uint256 offset, uint256 limit)
        external view returns (address[] memory who, Card[] memory list, uint256 total)
    {
        total = _rack.length;
        uint256 left = offset >= total ? 0 : total - offset;
        uint256 n = limit < left ? limit : left;
        who = new address[](n);
        list = new Card[](n);
        uint256 found;
        for (uint256 i; i < n; i++) {
            address a = _rack[total - 1 - offset - i];
            if (cards[a].listed) { who[found] = a; list[found++] = cards[a]; }
        }
        assembly { mstore(who, found) mstore(list, found) }
    }

    /// Everyone `me` has asked or been asked by. state: 0 none, 1 I asked, 2 they asked, 3 pen pals.
    function peopleOf(address me) external view returns (Person[] memory out) {
        address[] storage p = _people[me];
        out = new Person[](p.length);
        for (uint256 i; i < p.length; i++) {
            address a = p[i];
            bytes32 k = pairKey(me, a);
            uint8 b = bond[k];
            uint8 s = b == PEN_PALS ? 3 : (b == NONE || _faded(k)) ? 0 : b == _askedBy(me, a) ? 1 : 2;
            out[i] = Person(a, s, _askedAt[k], s == 1 || s == 2 ? _line[k] : "");
        }
    }

    /// Letters posted, letters on the way right now, pen-pal pairs, cards ever pinned.
    function stats() external view returns (uint256 posted, uint256 onTheWay, uint256 pairs, uint256 pinned) {
        posted = letters.length;
        for (uint256 i = posted; i > 0; i--) {
            Letter storage l = letters[i - 1];
            if (l.sentAt + 7 days <= block.timestamp) break;
            if (l.arrivesAt > block.timestamp) onTheWay++;
        }
        return (posted, onTheWay, penPals, _rack.length);
    }

    function pairKey(address a, address b) public pure returns (bytes32) {
        return a < b ? keccak256(abi.encodePacked(a, b)) : keccak256(abi.encodePacked(b, a));
    }

    // -------------------------------------------------------------- internal

    function _askedBy(address from, address to) private pure returns (uint8) {
        return from < to ? ASKED_BY_LOW : ASKED_BY_HIGH;
    }

    function _faded(bytes32 k) private view returns (bool) {
        return _askedAt[k] + ASK_LIFETIME <= block.timestamp;
    }

    function _accept(address from, address to, bytes32 k) private {
        _closeAsk(from, to, k);
        bond[k] = PEN_PALS;
        penPals++;
        emit Accepted(from, to);
    }

    function _closeAsk(address from, address to, bytes32 k) private {
        bond[k] = NONE;
        delete _line[k];
        openAsks[from]--;
        address[] storage a = _asks[from];
        for (uint256 i; i < a.length; i++) {
            if (a[i] == to) { a[i] = a[a.length - 1]; a.pop(); break; }
        }
    }

    /// Asks nobody answered in 14 days stop counting towards the five.
    function _dropFaded(address from) private {
        address[] storage a = _asks[from];
        for (uint256 i = a.length; i > 0; i--) {
            address to = a[i - 1];
            bytes32 k = pairKey(from, to);
            if (_faded(k)) _closeAsk(from, to, k);
        }
    }
}
