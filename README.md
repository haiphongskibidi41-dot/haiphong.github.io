# StudyManager Pro (PWA + Firebase)

Ứng dụng quản lý lớp học: học sinh tự đăng ký, ghi nhận có mặt/nghỉ có phép; quản trị viên quản lý hồ sơ, điểm danh, điểm số và học phí.

## Quan trọng trước khi dùng thật

- Đây là bộ mã nguồn khởi đầu có thể triển khai, cần cấu hình Firebase theo hướng dẫn dưới đây.
- Không có giới hạn số lượng học sinh được đặt cứng trong giao diện; giới hạn thực tế phụ thuộc gói Firebase, hạn mức và chi phí.
- Học phí được tính: số buổi có trạng thái `present` × đơn giá/buổi do admin đặt. Trạng thái `excused` không tính.
- Học sinh đăng ký xong dùng được ngay. Học sinh không được tự sửa hồ sơ, điểm, học phí hoặc lịch sử điểm danh.
- PWA cần HTTPS hoặc localhost. GitHub Pages hỗ trợ HTTPS.
- Thông báo push yêu cầu trình duyệt hỗ trợ, người quản trị cấp quyền thông báo và cấu hình Firebase Cloud Messaging. Admin cũng có danh sách thông báo bên trong ứng dụng.
- Với người học chưa thành niên, chỉ triển khai sau khi phụ huynh/người giám hộ đồng ý; chỉ thu thập dữ liệu thực sự cần thiết. Không đưa thông tin nhạy cảm lên hệ thống.

## A. Tạo Firebase project

1. Mở https://console.firebase.google.com/ và tạo project mới.
2. Thêm ứng dụng Web (biểu tượng `</>`), đặt tên `StudyManager Pro`.
3. Sao chép Firebase config vào `firebase-config.js`, thay toàn bộ `THAY_...` và `TEN_PROJECT`.
4. Authentication → Sign-in method → bật **Email/Password**.
5. Firestore Database → Create database → Production mode.
6. Firestore → Rules: dán nội dung `firestore.rules` rồi Publish.
7. Project settings → Cloud Messaging → Web Push certificates → Generate key pair. Sao chép public key vào `vapidKey` trong `firebase-config.js`.
8. Cập nhật cùng Firebase config trong `firebase-messaging-sw.js` (không để placeholder).

## B. Đưa website lên GitHub Pages

1. Giải nén ZIP.
2. Mở repository GitHub Pages của bạn.
3. Tải các file/thư mục trong `studymanager-pro` lên thư mục gốc repository (không chỉ tải file ZIP).
4. Commit changes.
5. Chờ GitHub Pages deploy; mở URL HTTPS.
6. Nếu trang báo chưa cấu hình Firebase, kiểm tra lại `firebase-config.js`.

## C. Tạo tài khoản quản trị DUY NHẤT

1. Mở website, chọn Tạo tài khoản và đăng ký bằng email của bạn như tài khoản bình thường.
2. Trên máy tính của bạn, cài Node.js LTS.
3. Firebase Console → Project settings → Service accounts → Generate new private key.
4. Tải file JSON về máy riêng, giữ bí mật tuyệt đối. Không đưa file này vào repository, không gửi cho học sinh.
5. Trong thư mục dự án, mở terminal:
   ```bash
   npm install firebase-admin
   ```
6. Chạy lệnh (Windows PowerShell):
   ```powershell
   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\duong-dan\service-account.json"
   node admin-set-claim.js email-cua-ban@example.com
   ```
7. Đăng xuất khỏi website rồi đăng nhập lại. Tài khoản này có quyền admin. Không chia sẻ file service account.

## D. Bật thông báo trên máy tính/điện thoại

1. Deploy Functions (phần E bên dưới) để thông báo được tạo khi học sinh đăng ký/điểm danh.
2. Đăng nhập tài khoản admin trên trình duyệt được hỗ trợ; cho phép thông báo khi trình duyệt hỏi.
3. Trên iPhone/iPad, cài PWA ra Home Screen trước; khả năng Web Push phụ thuộc phiên bản iOS/iPadOS. Android/desktop cũng cần trình duyệt hỗ trợ.
4. Nếu đã bấm chặn, vào cài đặt trình duyệt và cho phép Notifications cho website.
5. Dù không bật push, mục **Thông báo** trong bảng quản trị vẫn hiển thị thông báo trong ứng dụng.

## E. Triển khai Cloud Functions

Cần bật Blaze billing cho Cloud Functions; có thể phát sinh phí. Đặt ngân sách/cảnh báo trước.

1. Cài Firebase CLI:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase init functions
   ```
   Chọn project đã tạo, JavaScript, Node 20. Nếu CLI tạo thư mục functions mẫu, thay `functions/index.js` và `functions/package.json` bằng bản trong ZIP.
2. Trong thư mục `functions`:
   ```bash
   npm install
   ```
3. Từ thư mục gốc:
   ```bash
   firebase deploy --only functions
   ```
4. Kiểm tra Functions trong Firebase Console.

## F. Cấu trúc dữ liệu

- `users/{uid}`: hồ sơ học sinh, học phí/buổi, điểm và nhận xét.
- `attendance/{id}`: mỗi xác nhận điểm danh.
- `notifications/{id}`: thông báo cho admin (chỉ Cloud Functions tạo).
- `admins/{uid}/devices/{token}`: thiết bị nhận push của admin.

## G. Quy tắc vận hành

- Đơn giá/buổi mặc định là 0. Admin vào bảng **Học sinh**, nhập học phí/buổi và nhấn Lưu phí.
- Điểm danh có mặt mới tính vào số buổi học phí; nghỉ có phép không tính.
- Khi admin chỉnh trạng thái điểm danh, tổng buổi và học phí tự cập nhật.
- Admin nhập điểm trong tab **Điểm số**.
- Xuất CSV trong tab **Học phí** để mở bằng Excel.
- Mỗi học sinh hiện có một môn/lịch chính trong hồ sơ; muốn nhiều môn hoặc nhiều ca học cho một học sinh thì cần mở rộng mô hình dữ liệu.

## H. Kiểm tra trước khi dùng

- Thử tạo một tài khoản học sinh test và một tài khoản admin riêng.
- Kiểm tra học sinh không thể đọc hồ sơ người khác, sửa điểm/học phí hoặc tự sửa điểm danh.
- Kiểm tra admin có thể xem dữ liệu và sửa thông tin.
- Kiểm tra trên điện thoại, máy tính và trình duyệt riêng tư.
- Không dùng dữ liệu học sinh thật để thử nghiệm.
