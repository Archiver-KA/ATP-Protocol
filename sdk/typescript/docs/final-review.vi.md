# ATP SDK — hồ sơ duyệt commit

Ngày 05/11/2026. Trạng thái: **CODE HOÀN THÀNH CỤC BỘ — CHƯA ĐƯỢC CHẤP THUẬN COMMIT/PUSH**.

## Bundle dự kiến

- Repository đích: Archiver-KA/ATP-Protocol.
- Base: bc2891f9290302d208292586b3216904ffda22a0; đã đọc lại main và xác nhận cùng SHA.
- Nhánh đề xuất: feat/atp-sdk-v0.1; chưa tạo nhánh trên GitHub.
- Chuỗi commit đề xuất: 8 checkpoint C0–C7, mỗi patch có build/test/import xanh.
- Tài liệu quy phạm đối chiếu: Archiver-KA/ATP-Protocol-Docs@188cb3ec99320bb6c59a4758ce341ff27f6adb3e.
- Bản patch, manifest checksum và package tarball đi kèm bundle review trong workspace.
- Approval thực tế của người dùng: **CHƯA CÓ**.

## Phạm vi đã triển khai

Chuỗi duyệt gồm C0 ABI/provenance, C1 hash/signing/phí, C2 deployment/read,
C3 lifecycle/write/readback, C4 session/executor, C5 tranh chấp, C6 projections
và C7 client/integration/CI/tài liệu. Các state được tách từ code đã qua TDD,
kiểm lại độc lập và xuất patch nối tiếp; không tạo commit đỏ trên GitHub.

SDK 0.1.0 có concrete ABI/type, enum đúng ordinal, hash/ID/EIP-712/proof codec,
quote phí integer, deployment verification, canonical read/provenance/error,
prepare/simulate/write/readback và typed public action facade.
Có direct lifecycle/inventory, session/revoke/factory/executor/fund/sweep,
case/consensus/award, fee claim, receipt và metadata.
Source hash pin bao gồm 291 file Solidity/dependency/config; generator kiểm tra
actual compiler metadata trước khi ghi provenance. Reference lưu checksum 11 tài liệu.

Có README, ví dụ, type-level negative tests, scripts tái chạy kiểm chứng,
tarball/isolated consumer/browser bundle check và workflow CI. Không thay
contract Solidity, test protocol hoặc Python hiện hữu. Hai file cũ đổi chỉ là
README điều hướng và .gitignore để nhận SDK/CI; còn lại là file mới.

## Kết quả kiểm chứng

| Hạng mục                                                   | Kết quả                                                                         | Bằng chứng                               |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------- |
| Clean install                                              | npm ci thành công                                                               | evidence/clean-install.log               |
| Format, generated reproducibility, strict types/API, build | PASS                                                                            | evidence/verification-final.log          |
| SDK unit/conformance                                       | 67/67 PASS, không skip                                                          | evidence/verification-final.log          |
| Real-stack Anvil integration                               | 13/13 PASS, không skip                                                          | evidence/C7-reproducible-integration.log |
| Foundry default                                            | 367/367 PASS, không skip                                                        | evidence/protocol-default.log            |
| Foundry ci profile                                         | 367/367 PASS, không skip; 5.000 fuzz, 1.000 invariant run/depth 500 theo config | evidence/protocol-ci.log                 |
| Python metadata                                            | 21/21 PASS                                                                      | evidence/python-final.log                |
| Package                                                    | tarball cài/import được trong consumer sạch; browser bundle PASS                | evidence/package-check.json              |
| Acceptance replay                                          | C0–C7: tắt feature thì đỏ, code hiện tại thì xanh                               | evidence/replay/manifest.json            |
| Protocol formatting                                        | exit 0                                                                          | evidence/protocol-format.log             |
| Protocol high-severity lint                                | exit 0, một warning sẵn có trong test receipt                                   | evidence/protocol-lint-high.log          |

Hai profile Foundry chạy cùng 367 test; không cộng thành 734 test khác nhau.
Warning lint ở test/receipt/ATPReceipt.t.sol:225 là phép tạo mask (1 << bits);
không sửa test protocol trong thay đổi SDK và không tuyên bố lint không warning.
Môi trường được kiểm: Node 24.22.1, npm 11.9.0, Foundry 1.7.1, Solc 0.8.24,
TypeScript 6.0.3 và viem 2.53.1.

## Các vòng code và review/fix

Type-check cho ví dụ và negative API contract cũng đạt; xem
evidence/api-types-final.log.

Preview C0–C7 được ghi trước implementation; log RED gốc thể hiện assertion
chức năng còn thiếu, sau đó log GREEN. Các test âm có thể đã pass khi stub còn
throw; acceptance dương của vòng phải đỏ. Setup/tool/import failure không tính RED.

| Vòng fix | Finding                                                                                                          | Cách xử lý/test tái hiện                                                                                  |
| -------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| F01      | Generic view chưa verify runtime; simulation dùng latest khác snapshot; receipt timeout mất unknown/hash context | 3 regression đỏ trước; verify trước read, simulate cùng canonical hash, giữ typed unknown/hash; test xanh |
| F02      | Thiếu CaseTraceKind; wire JSON âm thầm làm mất/đổi dữ liệu                                                       | Exact normative enum inventory và unsafe serialization đỏ trước; bổ sung enum, codec strict; xanh         |
| F03      | Provenance băm ASCII hex thay vì bytes                                                                           | 16 kiểm tra crypto độc lập đỏ trước; sửa raw-byte SHA-256; xanh                                           |
| F04      | Compiler labels chưa validate actual artifact metadata; source pin chưa phủ dependency/config                    | Test artifact đúng/sai đỏ trước; validate compiler/optimizer/viaIR/EVM/bytecode, pin 291 file; xanh       |

C3/C5 type checks ban đầu cũng phát hiện dynamic ABI inference và union typed-data
không đủ hẹp; đã sửa type, không tắt strict hay dùng any trong SDK runtime.
Formatter dời một @ts-expect-error trong type test; đã đặt lại đúng property,
giữ nguyên yêu cầu bigint. Fixture Anvil dùng latest tường minh và so địa chỉ theo
giá trị; không sửa SDK để âm thầm hạ finality hoặc bỏ kiểm address.

Replay là kiểm tra feature-ablation tái lập trên code hiện tại, **không** phải
snapshot lịch sử được dựng lại. Log RED/GREEN theo thời gian là bằng chứng riêng;
không tuyên bố đã lưu exact preimage snapshot cho mọi vòng ban đầu.
F01 có snapshot digest trước/sau fix; replay có digest test/source trước/sau ablation.

Reviewer trong lượt này là agent triển khai tự review. Chưa có chấp thuận của
người dùng hoặc reviewer độc lập; không ghi nhận giả một review đã xảy ra.

## Giới hạn nghiệm thu

- Chưa commit, push, mở PR, chạy GitHub Actions trên remote hoặc publish npm.
- Chưa gọi live RPC/broadcast và chưa xác minh lại deployment BSC hiện thời.
- Chưa migrate runtime của sinera-app. Consumer sạch chứng minh package API;
  output parity và rollout App thực tế là công việc tích hợp riêng.
- Browser check là bundle compatibility, không phải end-to-end ví browser/Privy.
- Không có AA/EIP-7702/gas sponsorship implementation hoặc bằng chứng mới.
- API chỉ trả dữ liệu public có nguồn; private deadlines thiếu lịch sử vẫn unavailable.
- Verdict protocol vẫn LOCAL_CHECKS_PASS / PRODUCTION_PROMOTION_BLOCKED;
  không đóng các release/security/formal/operational gate của protocol.

## Cổng chấp thuận

Người dùng cần duyệt patch/checksum cụ thể và nhánh đích trước commit/push,
đúng chỉ dẫn ban đầu. Duyệt kế hoạch hay test xanh không thay thế approval đó.
Nếu patch hoặc base thay đổi, phải kiểm lại bundle và trình duyệt lại.
Merge, publication và deployment không nằm trong approval commit/push này.
