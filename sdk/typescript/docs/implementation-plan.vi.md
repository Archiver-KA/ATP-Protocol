# ATP SDK — kế hoạch triển khai đã siết theo tài liệu quy phạm

Baseline code: `Archiver-KA/ATP-Protocol@bc2891f9290302d208292586b3216904ffda22a0`.
Baseline tài liệu: `Archiver-KA/ATP-Protocol-Docs@188cb3ec99320bb6c59a4758ce341ff27f6adb3e`.

## Quyết định sau đối chiếu tài liệu

`ATP_DOCUMENTATION_INDEX.md` xác định `ATP_PROTOCOL_SPECIFICATION.md` là nguồn quy phạm; code chỉ là executable candidate. Bất kỳ lệch schema/hash/semantics nào phải chặn nghiệm thu. Stage machine, threat model và conformance matrix chỉ định tuyến bằng chứng; tài liệu lịch sử không được tự nâng thành chuẩn hiện hành.

Release verdict vẫn là `LOCAL_CHECKS_PASS / PRODUCTION_PROMOTION_BLOCKED`. Việc hoàn thành SDK không đóng G0–G9, không cấp quyền unpause/broadcast trên mạng thật hay publish package. Chỉ chạy giao dịch trên Anvil cục bộ trong triển khai này.

Mục tiêu hiện tại là package SDK 0.x cho protocol 2.4.0 hoàn chỉnh trong phạm vi public consumer: ABI/types/hash/signing, đọc có provenance, chuẩn bị/mô phỏng/gửi tường minh, lifecycle direct/delegated, session/executor, arbitration, inventory, fee claims, receipt và metadata. Runtime package không phụ thuộc App, Supabase, React hay nhà cung cấp ví. Consumer API là typed facade; gọi mutation nội bộ/role-admin qua facade bị từ chối.

## Tiêu chí chấp nhận có nguồn

| Vòng | Phạm vi                           | Quy phạm/evidence map                       | Kiểm chứng bắt buộc                                                                                             |
| ---- | --------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| C0   | Scaffold/ABI/generated schema     | ATP-C04/C05; spec §3–5                      | Sinh từ concrete ABI, schema/typehash khớp literal normative; regeneration sạch; package type/import            |
| C1   | Hash/typed data/proof codecs/fees | ATP-C03–06/C14–18; INV-11/16/17/31          | Oracle Solidity independent; mọi miền Core/ACM; integer rounding; canonical proof; biến thể từng trường         |
| C2   | Read/deployment/provenance/errors | ATP-C24/C33; INV-19/27/33                   | Cùng canonical block; wrong chain/runtime/config; lịch sử giữ identity; unavailable/unknown riêng               |
| C3   | Public calls/direct/inventory     | ATP-C07–13/C19/20/30; INV-03–06/15/23/24/26 | Real-stack Anvil; spender Vault; direct/revision/refund; boundary; creation pause không chặn exit               |
| C4   | Session/executor                  | ATP-C06/C11; spec §11; INV-32               | Root/delegate/operator/payer riêng; caps/scope/epoch/revocation; executor chỉ create, reset allowance/sweep     |
| C5   | Case/consensus/award              | ATP-C05/C20–32; INV-01–15/18/20/25/28–30    | Ba route đúng coalition/submitter, Tn cutoff, Tn+14d award, stale phase auto-advance, replay/rollback, ERC-1271 |
| C6   | Receipt/metadata/claims           | spec §10/13/19; INV-16/22/34/35             | Optional projections, exact bytes Keccak, append-only publisher revision, fee obligation khác paid cash         |
| C7   | Package/examples/verification     | Toàn bộ phạm vi SDK đã công bố              | Tarball consumer sạch, Node/browser smoke, Anvil journeys, Foundry/Python regression và full review evidence    |

### Các điều kiện thu hẹp rõ ràng

- Không bổ sung `getAtom` giả hoặc đọc private storage slot. Readback lấy field public; deadline chưa đủ nguồn trả unavailable. SDK không dùng đồng hồ UI làm lifecycle authority.
- Không tự diễn giải metadata lineage thành quan hệ CAEM, không tự materialize candidate/Order. Không đổi pinned deployment hay relabel historical locator trong App.
- Không hứa hỗ trợ AA/EIP-7702/gas sponsorship từ local EOA tests. Không tự triển khai những protocol upgrade trong các tài liệu 7702 đang là proposal/status riêng.
- SDK cung cấp adapter interface để App tích hợp; không refactor toàn bộ `sinera-app` ngoài scope package. App migration là bước nghiệm thu consumer riêng sau package, cần baseline checkout và tests App đầy đủ nếu thực hiện.
- Các deployment identity chỉ nhập sau exact manifest/runtime provenance; xác minh identity không phải chấp thuận transaction. Không có live-RPC claim mới nếu chưa thực sự chạy.

## Vòng kiểm soát thực hiện

Mỗi vòng ghi preview trước, thêm test trước implementation, lưu RED do assertion chức năng còn thiếu; tiếp theo code tối thiểu, GREEN, regression và review/fix. Setup/compile failure không được tính RED. Không sửa expected theo implementation để tạo xanh.

Code và bằng chứng được chuẩn bị cục bộ, không tạo commit đỏ. Mọi vòng giữ test và implementation patch/snapshot digest. Dừng trước commit/push để người dùng duyệt bundle cụ thể; yêu cầu “triển khai đến hoàn thành” không bỏ cổng approval đã đặt trước đó. Không có approval giả trong hồ sơ.

## Preview C0

Tạo `sdk/typescript` với TypeScript strict, viem/Vitest, scripts sinh ABI/schema từ source pin và `forge` artifacts. Test đầu tiên sẽ yêu cầu ABI chứa create/accept/timeout/award/metadata đúng concrete schema và yêu cầu normative type strings đúng từng byte. Scaffold có thể build nhưng registry ABI ban đầu rỗng; test phải đỏ ở assertion thiếu ABI/schema. Chỉ sau log RED mới tạo generator và chạy GREEN.

Preview các vòng sau sẽ nằm trong `sdk/typescript/evidence/Cx-preview.md` trước khi thêm implementation của vòng đó. Final review sẽ liệt kê phạm vi pass thực tế, limitation và digest của toàn bộ bundle; trạng thái commit approval mặc định là CHƯA CÓ.
