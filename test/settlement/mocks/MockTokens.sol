// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { ERC20 } from "openzeppelin-contracts/token/ERC20/ERC20.sol";

contract MockERC20 is ERC20 {
    constructor(string memory name_, string memory symbol_) ERC20(name_, symbol_) { }

    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }
}

contract FeeOnTransferToken is ERC20 {
    uint256 private constant FEE_BPS = 100;

    constructor() ERC20("Fee Token", "FOT") { }

    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from == address(0) || to == address(0)) {
            super._update(from, to, value);
            return;
        }

        uint256 fee = value * FEE_BPS / 10_000;
        super._update(from, to, value - fee);
        if (fee != 0) super._update(from, address(0), fee);
    }
}

/// @dev Charges an additional amount to one configured sender. When the Vault is the charged
///      sender, the surcharge would otherwise be paid from other Atoms using the same token.
contract SenderFeeToken is ERC20 {
    uint256 private constant FEE_BPS = 100;

    address public chargedSender;

    constructor() ERC20("Sender Fee Token", "SFT") { }

    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }

    function setChargedSender(address sender) external {
        chargedSender = sender;
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (from != address(0) && to != address(0) && from == chargedSender) {
            uint256 fee = value * FEE_BPS / 10_000;
            if (fee != 0) super._update(from, address(0), fee);
        }
    }
}

/// @dev Delivers less than requested from one configured sender while debiting the full amount.
contract ReceiverFeeToken is ERC20 {
    uint256 private constant FEE_BPS = 100;

    address public chargedSender;

    constructor() ERC20("Receiver Fee Token", "RFT") { }

    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }

    function setChargedSender(address sender) external {
        chargedSender = sender;
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0) && from == chargedSender) {
            uint256 fee = value * FEE_BPS / 10_000;
            super._update(from, to, value - fee);
            if (fee != 0) super._update(from, address(0), fee);
            return;
        }
        super._update(from, to, value);
    }
}

/// @dev Models the custody-relevant effect of a negative or positive balance rebase.
contract MockRebasingToken is ERC20 {
    constructor() ERC20("Rebasing Token", "RBT") { }

    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }

    function rebaseDown(address account, uint256 amount) external {
        _burn(account, amount);
    }

    function rebaseUp(address account, uint256 amount) external {
        _mint(account, amount);
    }
}

contract PausableBlacklistToken is ERC20 {
    bool public paused;
    mapping(address account => bool blocked) public blacklisted;

    error TokenPaused();
    error Blacklisted(address account);

    constructor() ERC20("Controlled Token", "CTRL") { }

    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }

    function setPaused(bool paused_) external {
        paused = paused_;
    }

    function setBlacklisted(address account, bool blocked) external {
        blacklisted[account] = blocked;
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0)) {
            if (paused) revert TokenPaused();
            if (blacklisted[from]) revert Blacklisted(from);
            if (blacklisted[to]) revert Blacklisted(to);
        }
        super._update(from, to, value);
    }
}

/// @dev ERC20-shaped token whose transfer functions return no data, matching the legacy behavior
///      SafeERC20 supports for tokens such as USDT. This mock does not model USDT's privileged
///      controls and must not be treated as proof that any deployed token is safe.
contract NoReturnToken {
    string public constant name = "No Return Token";
    string public constant symbol = "NRT";
    uint8 public constant decimals = 6;

    mapping(address account => uint256 amount) public balanceOf;
    mapping(address owner => mapping(address spender => uint256 amount)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function mint(address recipient, uint256 amount) external {
        balanceOf[recipient] += amount;
        emit Transfer(address(0), recipient, amount);
    }

    function approve(address spender, uint256 amount) external {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
    }

    function transfer(address recipient, uint256 amount) external {
        _transfer(msg.sender, recipient, amount);
    }

    function transferFrom(address sender, address recipient, uint256 amount) external {
        uint256 allowed = allowance[sender][msg.sender];
        if (allowed != type(uint256).max) {
            allowance[sender][msg.sender] = allowed - amount;
            emit Approval(sender, msg.sender, allowed - amount);
        }
        _transfer(sender, recipient, amount);
    }

    function _transfer(address sender, address recipient, uint256 amount) private {
        balanceOf[sender] -= amount;
        balanceOf[recipient] += amount;
        emit Transfer(sender, recipient, amount);
    }
}

contract CallbackToken is ERC20 {
    address public callbackTarget;
    bytes public callbackData;
    bool public revertOnCallbackFailure;
    bool public lastCallbackSuccess;

    bool private _insideCallback;

    error CallbackFailed();

    constructor() ERC20("Callback Token", "CALL") { }

    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }

    function configureCallback(address target, bytes calldata data, bool revertOnFailure) external {
        callbackTarget = target;
        callbackData = data;
        revertOnCallbackFailure = revertOnFailure;
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (
            from == address(0) || to == address(0) || callbackTarget == address(0)
                || _insideCallback
        ) return;

        _insideCallback = true;
        (bool success,) = callbackTarget.call(callbackData);
        lastCallbackSuccess = success;
        _insideCallback = false;
        if (!success && revertOnCallbackFailure) revert CallbackFailed();
    }
}
