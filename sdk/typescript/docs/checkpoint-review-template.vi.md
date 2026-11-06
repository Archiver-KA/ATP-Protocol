# Mẫu kiểm soát một vòng code ATP SDK

Trạng thái mặc định: **DRAFT — CHƯA ĐƯỢC CHẤP THUẬN COMMIT**.
Mẫu này phục vụ triển khai sau; các chỗ trống không phải bằng chứng đã chạy.

## 1. Phạm vi và preview trước code

- Checkpoint / task:
- Repository:
- Nhánh đích:
- Base commit SHA:
- Mục tiêu và hành vi trước → sau:
- File sẽ đổi và lý do:
- API trước/sau, ví dụ input/output:
- Với transaction: chain, Core/config, caller/root/payer/signer, token, spender, amount, action và calldata decode:
- Tiêu chí chấp nhận:
- Những trường hợp bị từ chối:
- Compatibility và rủi ro cần review:

## 2. Baseline và RED

- Toolchain/lockfile/artifact digest:
- Baseline command, exit code, log:
- Test mới và expected độc lập (nguồn oracle Solidity/artifact):
- Tests-only patch và scaffold digest:
- Thời điểm chạy RED trước implementation:
- Command / snapshot digest:
- Assertion thất bại / exit code / log:
- Xác nhận thất bại vì hành vi còn thiếu, không phải lỗi setup/import/tool:

## 3. GREEN

- Implementation patch digest:
- Test RED ở trên chạy lại, cùng acceptance criteria:
- Command / thời điểm / exit code / log:
- Regression liên quan và kết quả:
- ABI/hash conformance và package/type checks phù hợp:
- Demo/dry-run/readback có nguồn:
- Check chưa chạy hoặc bị skip, cùng lý do:

## 4. Review và vòng fix

| Finding                                                  | Mức độ/ảnh hưởng | Test tái hiện hoặc test đã đỏ | Patch fix | GREEN và regression |
| -------------------------------------------------------- | ---------------- | ----------------------------- | --------- | ------------------- |
| Điền finding thực tế; ghi “không có” nếu không phát hiện |                  |                               |           |                     |

- Người/thực thể thực sự review:
- Caller/signer/domain và proof đã đối chiếu:
- Spender/funding/refund/caps đã đối chiếu:
- Rounding/state/deadline/config lịch sử đã đối chiếu:
- Error/reorg/unknown outcome đã đối chiếu:
- Finding chưa xử lý, limitation và tác động:

## 5. Preview cuối để người dùng duyệt

- Final diff / danh sách file:
- Final patch digest và base SHA:
- Tóm tắt kết quả RED → GREEN:
- Kết quả regression và review/fix:
- Example API hoặc transaction preview sau thay đổi:
- Commit message đề xuất:
- Hành động đang xin chấp thuận: commit / push (phân biệt rõ):

**Cổng commit:** chỉ tiếp tục khi có lời chấp thuận thực tế của người dùng cho bundle này. Không tự điền approval, không coi việc test pass là approval. Nếu bundle thay đổi thì cập nhật preview, kiểm lại và nhận approval phù hợp.

## 6. Approval và hành động thực tế

- Lời chấp thuận nguyên văn / tham chiếu hội thoại: **CHƯA CÓ**
- Checkpoint / branch / base / patch digest được duyệt:
- Approval có bao gồm push không:
- Đối chiếu file thực tế với bundle ngay trước commit:
- Commit SHA sau khi được duyệt:
- Push/PR nếu đã được cho phép:
- CI trên exact commit SHA:
- Nếu CI fail: checkpoint fix tiếp theo, chưa merge:

Không ghi private key, token, `.env` hoặc payload bí mật vào evidence. Merge, publish package và deploy có scope/approval riêng theo chỉ dẫn người dùng.
