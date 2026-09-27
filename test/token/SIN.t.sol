// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { Test } from "forge-std/Test.sol";

import { SIN } from "../../src/token/SIN.sol";

contract SINTest is Test {
    uint256 private constant HOLDER_KEY = 0xA11CE;
    uint256 private constant SPENDER_KEY = 0xB0B;
    uint256 private constant SUPPLY = 1_000_000_000 ether;

    bytes32 private constant PERMIT_TYPEHASH = keccak256(
        "Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"
    );

    address private holder;
    address private spender;
    SIN private sin;

    function setUp() public {
        holder = vm.addr(HOLDER_KEY);
        spender = vm.addr(SPENDER_KEY);
        sin = new SIN(holder, SUPPLY);
    }

    function test_FixedSupplyAndSINIdentity() public view {
        assertEq(sin.name(), "Sinera");
        assertEq(sin.symbol(), "SIN");
        assertEq(sin.VERSION(), "1.0.0");
        assertEq(sin.decimals(), 18);
        assertEq(sin.totalSupply(), SUPPLY);
        assertEq(sin.balanceOf(holder), SUPPLY);
        assertEq(sin.balanceOf(address(this)), 0);
    }

    function test_ConstructorRejectsZeroHolderAndZeroSupply() public {
        vm.expectRevert(SIN.ZeroInitialHolder.selector);
        new SIN(address(0), SUPPLY);

        vm.expectRevert(SIN.ZeroInitialSupply.selector);
        new SIN(holder, 0);
    }

    function test_PermitSetsAllowanceAndCannotReplay() public {
        uint256 value = 50_000 ether;
        uint256 deadline = block.timestamp + 1 days;
        bytes32 digest = _permitDigest(holder, spender, value, sin.nonces(holder), deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(HOLDER_KEY, digest);

        sin.permit(holder, spender, value, deadline, v, r, s);
        assertEq(sin.allowance(holder, spender), value);
        assertEq(sin.nonces(holder), 1);

        vm.expectRevert();
        sin.permit(holder, spender, value, deadline, v, r, s);
    }

    function test_PermitRejectsWrongSignerAndExpiredDeadline() public {
        uint256 value = 1 ether;
        uint256 deadline = block.timestamp + 1 days;
        bytes32 digest = _permitDigest(holder, spender, value, sin.nonces(holder), deadline);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(SPENDER_KEY, digest);

        vm.expectRevert();
        sin.permit(holder, spender, value, deadline, v, r, s);

        deadline = block.timestamp - 1;
        digest = _permitDigest(holder, spender, value, sin.nonces(holder), deadline);
        (v, r, s) = vm.sign(HOLDER_KEY, digest);
        vm.expectRevert();
        sin.permit(holder, spender, value, deadline, v, r, s);
    }

    function _permitDigest(
        address owner,
        address approvedSpender,
        uint256 value,
        uint256 nonce,
        uint256 deadline
    ) private view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(PERMIT_TYPEHASH, owner, approvedSpender, value, nonce, deadline)
        );
        return keccak256(abi.encodePacked("\x19\x01", sin.DOMAIN_SEPARATOR(), structHash));
    }
}
