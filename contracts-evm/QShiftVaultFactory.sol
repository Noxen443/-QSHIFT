// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IQShiftToken {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address recipient, uint256 amount) external returns (bool);
}

contract QShiftVault {
    error NotOwner();
    error InvalidSecret();
    error AlreadyClosed();
    error VaultIsClosed();
    error RecoveryNotRequested();
    error RecoveryDelayNotElapsed();
    error RecoveryAlreadyRequested();
    error InvalidCommitment();
    error UnauthorizedFactory();
    error TransferFailed();

    address public immutable factory;
    address public immutable owner;
    address public immutable recovery;
    uint256 public immutable recoveryDelay;

    bytes32 public commitment;
    uint256 public recoveryRequestedAt;
    bool public closed;

    event RecoveryRequested(uint256 availableAt);
    event VaultClosed(address indexed destination, uint256 nativeAmount);

    modifier onlyOpen() {
        if (closed) revert VaultIsClosed();
        _;
    }

    constructor(address _owner, address _recovery, uint256 _recoveryDelay) payable {
        require(_owner != address(0) && _recovery != address(0), "zero address");
        require(_recoveryDelay >= 5 minutes && _recoveryDelay <= 365 days, "invalid delay");
        factory = msg.sender;
        owner = _owner;
        recovery = _recovery;
        recoveryDelay = _recoveryDelay;
    }

    function setCommitment(bytes32 _commitment) external {
        if (msg.sender != factory) revert UnauthorizedFactory();
        if (commitment != bytes32(0) || _commitment == bytes32(0)) revert InvalidCommitment();
        commitment = _commitment;
    }

    receive() external payable onlyOpen {
        if (commitment == bytes32(0)) revert InvalidCommitment();
    }

    function _matches(bytes32 secret) internal view returns (bool) {
        return commitment == keccak256(abi.encode(block.chainid, address(this), secret, recovery));
    }

    function requestRecovery(bytes32 secret) external onlyOpen {
        if (!_matches(secret)) revert InvalidSecret();
        if (recoveryRequestedAt != 0) revert RecoveryAlreadyRequested();
        recoveryRequestedAt = block.timestamp;
        emit RecoveryRequested(block.timestamp + recoveryDelay);
    }

    function withdraw(bytes32 secret, address[] calldata tokens) external onlyOpen {
        if (msg.sender != owner) revert NotOwner();
        if (!_matches(secret)) revert InvalidSecret();
        _closeAndSweep(tokens);
    }

    function executeRecovery(bytes32 secret, address[] calldata tokens) external onlyOpen {
        if (!_matches(secret)) revert InvalidSecret();
        uint256 requestedAt = recoveryRequestedAt;
        if (requestedAt == 0) revert RecoveryNotRequested();
        if (block.timestamp < requestedAt + recoveryDelay) revert RecoveryDelayNotElapsed();
        _closeAndSweep(tokens);
    }

    function _closeAndSweep(address[] calldata tokens) internal {
        closed = true;
        recoveryRequestedAt = 0;
        for (uint256 i = 0; i < tokens.length; i++) {
            _sweepToken(tokens[i]);
        }
        uint256 nativeAmount = address(this).balance;
        emit VaultClosed(recovery, nativeAmount);
        if (nativeAmount > 0) {
            (bool ok, ) = recovery.call{value: nativeAmount}("");
            if (!ok) revert TransferFailed();
        }
    }

    function sweepAfterClose(address token) external {
        if (!closed) revert VaultIsClosed();
        _sweepToken(token);
    }

    function _sweepToken(address token) internal {
        uint256 balance = IQShiftToken(token).balanceOf(address(this));
        if (balance == 0) return;
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IQShiftToken.transfer.selector, recovery, balance)
        );
        if (!ok || (data.length > 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }
}

contract QShiftVaultFactory {
    event VaultCreated(
        address indexed owner,
        address indexed vault,
        address indexed recovery,
        bytes32 commitment,
        uint256 recoveryDelay
    );

    function predictVault(
        address owner,
        address recovery,
        uint256 recoveryDelay,
        bytes32 salt
    ) external view returns (address predicted) {
        bytes32 initCodeHash = keccak256(
            abi.encodePacked(
                type(QShiftVault).creationCode,
                abi.encode(owner, recovery, recoveryDelay)
            )
        );
        bytes32 data = keccak256(abi.encodePacked(bytes1(0xff), address(this), salt, initCodeHash));
        predicted = address(uint160(uint256(data)));
    }

    function createVault(
        address recovery,
        bytes32 commitment,
        uint256 recoveryDelay,
        bytes32 salt
    ) external payable returns (address vaultAddress) {
        QShiftVault vault = new QShiftVault{salt: salt, value: msg.value}(
            msg.sender,
            recovery,
            recoveryDelay
        );
        vault.setCommitment(commitment);
        vaultAddress = address(vault);
        emit VaultCreated(msg.sender, vaultAddress, recovery, commitment, recoveryDelay);
    }
}
