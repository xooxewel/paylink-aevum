// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @title PayLinkEscrow
/// @notice Payment-link escrow for small sellers, settled in tUSD8 on QDay Aevum testnet.
/// @dev Flow: seller creates a link -> buyer pays into escrow -> seller marks delivered ->
///      buyer confirms release. If the seller never delivers by the expiry, the buyer
///      reclaims. If the buyer never confirms after delivery + expiry, the seller claims.
///      The seller may refund a paid link at any time before release.
interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
}

contract PayLinkEscrow {
    enum Status { None, Created, Paid, Released, Refunded, Cancelled }

    struct Link {
        address seller;
        address buyer;
        uint256 amount;      // tUSD8 base units (6 decimals)
        bytes32 memoHash;    // keccak256 of the order memo shown in the link
        uint64 expiry;       // pay-by / deliver-by deadline (unix seconds)
        bool delivered;
        Status status;
    }

    IERC20 public immutable token;
    uint256 public nextId = 1;
    mapping(uint256 => Link) private _links;
    uint256 private _lock = 1;

    event LinkCreated(uint256 indexed id, address indexed seller, uint256 amount, bytes32 memoHash, uint64 expiry);
    event LinkPaid(uint256 indexed id, address indexed buyer, uint256 amount);
    event Delivered(uint256 indexed id);
    event Released(uint256 indexed id, address indexed seller, uint256 amount);
    event Refunded(uint256 indexed id, address indexed buyer, uint256 amount);
    event Cancelled(uint256 indexed id);

    modifier nonReentrant() {
        require(_lock == 1, "reentrant");
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address token_) {
        require(token_ != address(0), "zero token");
        token = IERC20(token_);
    }

    /// @notice Seller creates a shareable payment link. Returns the link id used in ?id= URLs.
    function createLink(uint256 amount, bytes32 memoHash, uint64 expiry) external returns (uint256 id) {
        require(amount > 0, "zero amount");
        require(expiry > block.timestamp, "expiry in past");
        id = nextId++;
        _links[id] = Link({
            seller: msg.sender,
            buyer: address(0),
            amount: amount,
            memoHash: memoHash,
            expiry: expiry,
            delivered: false,
            status: Status.Created
        });
        emit LinkCreated(id, msg.sender, amount, memoHash, expiry);
    }

    /// @notice Buyer pays the exact link amount into escrow (requires prior tUSD8 approval).
    function pay(uint256 id) external nonReentrant {
        Link storage l = _links[id];
        require(l.status == Status.Created, "not payable");
        require(block.timestamp < l.expiry, "link expired");
        require(msg.sender != l.seller, "seller cannot pay own link");
        l.buyer = msg.sender;
        l.status = Status.Paid;
        require(token.transferFrom(msg.sender, address(this), l.amount), "transfer failed");
        emit LinkPaid(id, msg.sender, l.amount);
    }

    /// @notice Seller marks the order delivered (printed/shipped).
    function markDelivered(uint256 id) external {
        Link storage l = _links[id];
        require(l.status == Status.Paid, "not paid");
        require(msg.sender == l.seller, "only seller");
        require(!l.delivered, "already delivered");
        l.delivered = true;
        emit Delivered(id);
    }

    /// @notice Buyer confirms receipt; escrow releases to the seller.
    function confirmRelease(uint256 id) external nonReentrant {
        Link storage l = _links[id];
        require(l.status == Status.Paid, "not paid");
        require(msg.sender == l.buyer, "only buyer");
        _release(id, l);
    }

    /// @notice Seller claims after delivering, once the expiry passes without buyer action.
    function claimAfterExpiry(uint256 id) external nonReentrant {
        Link storage l = _links[id];
        require(l.status == Status.Paid, "not paid");
        require(msg.sender == l.seller, "only seller");
        require(l.delivered, "not delivered");
        require(block.timestamp > l.expiry, "not expired yet");
        _release(id, l);
    }

    /// @notice Seller refunds the buyer any time before release.
    function refund(uint256 id) external nonReentrant {
        Link storage l = _links[id];
        require(l.status == Status.Paid, "not paid");
        require(msg.sender == l.seller, "only seller");
        _refund(id, l);
    }

    /// @notice Buyer reclaims if the seller never delivered by the expiry.
    function reclaimExpired(uint256 id) external nonReentrant {
        Link storage l = _links[id];
        require(l.status == Status.Paid, "not paid");
        require(msg.sender == l.buyer, "only buyer");
        require(!l.delivered, "already delivered");
        require(block.timestamp > l.expiry, "not expired yet");
        _refund(id, l);
    }

    /// @notice Seller cancels an unpaid link.
    function cancel(uint256 id) external {
        Link storage l = _links[id];
        require(l.status == Status.Created, "not cancellable");
        require(msg.sender == l.seller, "only seller");
        l.status = Status.Cancelled;
        emit Cancelled(id);
    }

    function getLink(uint256 id) external view returns (Link memory) {
        return _links[id];
    }

    function _release(uint256 id, Link storage l) private {
        l.status = Status.Released;
        require(token.transfer(l.seller, l.amount), "transfer failed");
        emit Released(id, l.seller, l.amount);
    }

    function _refund(uint256 id, Link storage l) private {
        l.status = Status.Refunded;
        require(token.transfer(l.buyer, l.amount), "transfer failed");
        emit Refunded(id, l.buyer, l.amount);
    }
}
