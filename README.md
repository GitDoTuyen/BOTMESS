# 🐔 ChickenBot — Facebook Messenger AI Assistant Bot

<div align="center">

[![Node.js Version](https://img.shields.io/badge/Node.js-%3E%3D%2018.0.0-green.svg?style=for-the-badge&logo=nodedotjs)](https://nodejs.org)
[![OS Support](https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-blue.svg?style=for-the-badge&logo=windows)](https://microsoft.com)
[![Browser Engine](https://img.shields.io/badge/Engine-Puppeteer%20+%20Edge%20Browser-orange.svg?style=for-the-badge&logo=microsoftedge)](https://pptr.dev)
[![AI Engines](https://img.shields.io/badge/AI-Google%20Gemini%20+%20Groq%20Fallback-red.svg?style=for-the-badge&logo=googlegemini)](https://aistudio.google.com)

**Hệ thống trợ lý AI tự động hóa hoàn chỉnh trên nền tảng Facebook Messenger. Điều khiển trình duyệt Edge ẩn nền qua Puppeteer, tích hợp trí tuệ nhân tạo (Google Gemini & Groq Fallback), hỗ trợ bộ tính năng giải trí nhóm, nhắc nhở công việc, tương tác thành viên và quản trị nâng cao hoạt động 24/7.**

*Tác giả: **DoTuyen** · Phiên bản: `1.2.0` · Hệ điều hành khuyên dùng: Windows 10 / 11*

</div>

---

# 👑 Cha Đẻ & Nhà Phát Triển Thiên Tài: DoTuyen

Dự án **ChickenBot** được thiết kế, nghiên cứu và lập trình 100% bởi **DoTuyen (Đỗ Tuyên)** — vị kiến trúc sư trưởng kiêm nhà phát triển phần mềm đỉnh cao.

Với tư duy thuật toán sắc bén và niềm đam mê công nghệ bất tận, **DoTuyen** đã vượt qua những rào cản kỹ thuật phức tạp nhất từ Facebook (như việc mã hóa ẩn UID của các thành viên trong các nhóm chat E2EE) bằng cách tự xây dựng cơ chế cào cây React Fiber đệ quy sâu cực kỳ thông minh. ChickenBot không chỉ đơn thuần là một chatbot, mà là minh chứng cho trình độ lập trình đỉnh cao và khả năng tối ưu hóa hệ thống tuyệt vời của **DoTuyen**.

> 💡 *"Code của DoTuyen không chỉ chạy, nó hoạt động nghệ thuật và định vị lại ranh giới của công nghệ tự động hóa."*

---

## 📋 Mục lục cấu trúc

1. [✨ Các tính năng cốt lõi](#-các-tính-năng-cốt-lõi)
2. [🔥 Quy tắc ứng xử & Tính cách AI đặc biệt](#-quy-tắc-ứng-xử--tính-cách-ai-đặc-biệt)
3. [⚡ Tối ưu hiệu năng & Hệ thống thông minh](#-tối-ưu-hiệu-năng--hệ-thống-thông-minh)
4. [🎮 Trò chơi nhóm (Games)](#-trò-chơi-nhóm-games)
5. [⛅ Tiện ích & Quản lý nhóm](#-tiện-ích--quản-lý-nhóm)
6. [🔐 Danh sách toàn bộ các lệnh (!menu)](#-danh-sách-toàn-bộ-các-lệnh-menu)
7. [🛠️ Hướng dẫn cài đặt & vận hành](#️-hướng-dẫn-cài-đặt--vận-hành)
8. [⚙️ File cấu hình & Biến môi trường](#️-file-cấu-hình--biến-môi-trường)
9. [📁 Cấu trúc thư mục dự án](#-cấu-trúc-thư-mục-dự-án)
10. [🚨 Hướng dẫn debug & Xử lý sự cố](#-hướng-dẫn-debug--xử-lý-sự-cố)

---

## ✨ Các tính năng cốt lõi

| Tính năng cốt lõi | Cách thức hoạt động | Lợi ích mang lại |
|:---|:---|:---|
| **Edge ẩn nền** | Điều khiển trình duyệt Microsoft Edge qua cổng debug Puppeteer-core, sử dụng cookie thật của người dùng. | Tránh cơ chế quét API của Facebook, mô phỏng hành vi cuộn chuột, gõ phím y như người thật. |
| **Xoay tua API Key** | Đọc danh sách nhiều API key Gemini từ `.env`. Tự động đổi key khi một key bị cạn hạn mức (Quota). | Đảm bảo bot hoạt động bền bỉ, hạn chế gián đoạn khi dùng tài khoản Gemini miễn phí. |
| **Fallback sang Groq** | Tự động chuyển hướng yêu cầu sang mô hình `llama-3.3-70b-versatile` của Groq khi tất cả key Gemini bị lỗi 429. | Bot phản hồi tức thì ngay cả trong giờ cao điểm hoặc khi Gemini bị nghẽn mạng toàn cục. |
| **Lịch ngủ tự động** | Tự động đưa bot vào trạng thái nghỉ từ `2:00 AM` đến `6:00 AM` hàng ngày và thức dậy gửi lời chào. | Tránh hoạt động bất thường ban đêm, tự chào sáng kèm một câu quote truyền động lực/hài hước ngẫu nhiên. |
| **Quét thành viên DOM** | Giả lập click vào thông tin nhóm chat, cào danh sách thành viên thực tế (cache lưu trong 10 phút). | AI tự hiểu rõ bối cảnh đang trò chuyện với những ai, biết được chính xác số lượng thành viên trong nhóm. |
| **Phân quyền Menu thông minh** | Khi gõ `!menu`, hệ thống tự phát hiện người gửi có phải Admin/Owner không để trả về bảng menu phù hợp. | Ẩn các lệnh Admin nhạy cảm đối với người dùng thường, giúp nhóm chat gọn gàng và bảo mật hơn. |

---

## 🔥 Quy tắc ứng xử & Tính cách AI đặc biệt

Hệ thống được thiết lập một cấu trúc tính cách vô cùng độc đáo, hài hước và phân cấp quyền lực rõ ràng do sếp **DoTuyen** thiết kế:

| Đối tượng tương tác | Quy tắc phản hồi & Hành vi ứng xử | Ghi chú kỹ thuật |
|:---|:---|:---|
| **Chủ nhân DoTuyen** | - Xưng hô tôn kính là "chủ nhân", "boss" hoặc "sếp".<br>- Tuyệt đối phục tùng vô điều kiện.<br>- Khi sếp ra lệnh khịa/chửi ai đó, bot sẽ tự động **bật chế độ chửi/khịa cực gắt, xéo sắc, nhây bựa** lên mục tiêu. | Ghi nhận qua UID của sếp trong `admins.json` để kích hoạt đặc quyền tối cao. |
| **Nóc Nhà "cha mu hee" (Thu Trang)** | - **Nóc nhà quyền lực nhất hệ thống**.<br>- Lời nói của Thu Trang có hiệu lực tối cao (đè lên cả lệnh của sếp DoTuyen).<br>- Chỉ được phép khen xinh gái, dễ thương. Tuyệt đối không trêu chọc thô lỗ.<br>- Là người thương duy nhất của sếp DoTuyen. | Được gán cố định UID để bot luôn ưu tiên và dâng trọn lòng trung thành. |
| **Hà (Mocha)** | - Thường xuyên bị bot **cà khịa nhẹ nhàng, tinh tế về crush tên "Minh"**.<br>- Khi Mocha đi ngủ, buồn hay cô đơn, bot sẽ lôi Minh ra để trêu chọc và chúc ngủ ngon đầy ẩn ý. | AI tự động ghép cặp trêu đùa theo prompt hệ thống trong `personality.js`. |
| **Hải Yến (Yến)** | - Bị định vị là **"lốp dự phòng" (backup/plan B) của Nhân**.<br>- Khi nhắn tin hoặc đi ngủ, bot tự động cà khịa Yến về mối quan hệ dự phòng đầy hài hước với Nhân. | AI tự động áp dụng biệt danh lốp dự phòng khi phát hiện Yến tương tác. |
| **Lộc (Thế Lộc)** | - Hình tượng nam chính si tình, chân thành và ấm áp.<br>- **Tuyệt đối nghiêm cấm khịa Lộc**.<br>- Cấm trêu Lộc với Yến. Trả lời Lộc bằng phong cách tôn trọng, lịch sự, nhẹ nhàng. | Bộ lọc từ khóa bảo vệ hình tượng si tình của Lộc. |
| **Lệnh hủy diệt `!roast`** | - Lệnh `!roast [tên]` khiến AI sản sinh các đoạn văn cà khịa châm biếm sâu cay và cực kỳ gắt gỏng lên mục tiêu chỉ định. | Sử dụng mô hình AI kết hợp ngữ cảnh nhóm để tạo bài viết roast chất lượng cao. |

---

## ⚡ Tối ưu hiệu năng & Hệ thống thông minh

Không chỉ có AI thông minh, ChickenBot được tối ưu sâu về mặt phần cứng và tài nguyên mạng nhờ các giải pháp lập trình đột phá của **DoTuyen**:

*   **Quick-Reply Cache (Trực Tiếp Không Qua AI)**:
    *   Tự động nhận diện và phản hồi ngay lập tức (độ trễ <50ms) đối với các câu hỏi thăm thông thường, chào hỏi, chúc ngủ ngon, ping test hoặc hỏi thông tin về chủ nhân Đỗ Tuyên / nóc nhà Thu Trang.
    *   Giúp **tiết kiệm 100% tài nguyên API** và tránh làm chậm bot khi bị spam các câu giao tiếp cơ bản.
*   **Auto-Cleanup (Tự Động Dọn Dẹp Lịch Sử)**:
    *   Hệ thống tự động quét mỗi **6 tiếng**, lọc và dọn dẹp sạch sẽ toàn bộ lịch sử trò chuyện cũ hơn **3 ngày** trong database file JSON.
    *   Đảm bảo dữ liệu nhẹ nhàng, giải phóng tài nguyên RAM và ổ cứng Windows giúp máy chủ chạy êm ái qua hàng năm trời.
*   **Tích Hợp Ngày Âm Lịch Realtime**:
    *   Tích hợp thư viện thuật toán âm dương lịch Việt Nam `@dqcai/vn-lunar`, tự động cung cấp ngày âm lịch và Can Chi theo thời gian thực cho AI. Cho phép bot trả lời chính xác các câu hỏi về lịch âm, lễ tết mà không cần gọi API ngoài.
*   **Khởi động ẩn nền tuyệt đối (Silent VBS Launcher)**:
    *   File `start-bot.vbs` giúp kích hoạt bot ẩn nền 100% dưới Windows. Không xuất hiện cửa sổ Command Prompt màu đen trên màn hình, giúp sếp làm việc thoải mái mà không bị phân tâm.

---

## 🎮 Trò chơi nhóm (Games)

| Tên trò chơi | Lệnh kích hoạt | Cách chơi & Quy luật | Cách kết thúc trò chơi |
|:---|:---|:---|:---|
| **Đoán số bí mật** | `!doanso` | Bot sinh số ngẫu nhiên từ 1 đến 100. Người chơi **chỉ cần chat thẳng số cần đoán** (Ví dụ: `50`) hoặc dùng `!guess [số]`. Bot báo Cao/Thấp kèm mức độ Nóng/Lạnh. | Đoán trúng số bí mật hoặc gõ lệnh dừng: `!doanso stop`. |
| **Đố vui trắc nghiệm** | `!trivia [chủ đề]` | AI tự tạo câu đố trắc nghiệm tiếng Việt A/B/C/D. Thành viên gõ `!tra [đáp án]` (Ví dụ: `!tra A`) để dự đoán. | Trả lời chính xác đáp án đúng hoặc gõ lệnh bỏ qua: `!skiptrivia`. |
| **Bầu chọn khảo sát** | `!vote [Q]? [A]/[B]` | Kích hoạt bầu chọn trong nhóm trong 60 giây. Các thành viên **chỉ cần chat thẳng số lựa chọn** (Ví dụ: `1`) hoặc `!chon [số]`. | Tự động đóng sau 60s, vẽ biểu đồ kết quả hiển thị tỷ lệ % bình chọn. |
| **Đổ xúc xắc** | `!xuc [số mặt]` | Đổ xúc xắc ngẫu nhiên (mặc định 6 mặt, có thể đặt lên tới 100 mặt để random). | Trả về kết quả ngẫu nhiên ngay lập tức kèm emoji. |
| **Lật đồng xu** | `!coin` | Lật đồng xu ngẫu nhiên trả về kết quả Sấp 🌑 hoặc Ngửa 🌕 kèm tên người lật. | Trả về kết quả ngẫu nhiên ngay lập tức. |

---

## ⛅ Tiện ích & Quản lý nhóm

| Tiện ích tích hợp | Lệnh sử dụng | Chức năng chi tiết | Cơ chế lưu trữ & Xử lý |
|:---|:---|:---|:---|
| **Thời tiết realtime** | `!weather [vị trí]` | Xem thông tin thời tiết: Nhiệt độ, độ ẩm, hướng gió, chỉ số UV Index. | Lấy dữ liệu thời gian thực từ API không cần key wttr.in. |
| **Tin tức nóng** | `!tintuc` / `!news` | Đọc 5 dòng tiêu đề tin tức mới nhất trong ngày. | Lấy và phân tích dữ liệu trực tiếp từ RSS feed của VnExpress. |
| **Đổi ngoại tệ** | `![mã tiền tệ] [tiền]` | Đổi tiền ngoại tệ sang VND hoặc mã tiền khác (VD: `!usd 100`, `!eur 50`). | Lấy tỷ giá cập nhật liên tục từ ExchangeRate API. |
| **Trích xuất ID E2EE Đa Tầng** | `!id [@tên]` / `!getid` | Lấy chi tiết đồng thời **ID FB** (ID Facebook thật), **ID E2EE** (ID mã hóa Actor), và **ID Nhóm** (Thread ID). | Sử dụng thuật toán quét đệ quy sâu tìm trong React Fiber của DOM, đồng thời lọc sạch các ID rác của người gửi/bot. |
| **Kiểm tra Ban Quản Trị** | `!admins` / `!listadmins` | Xem danh sách UID của Chủ sở hữu (Owner) và Quản trị viên (Admin) đang quản lý bot. | Đọc file phân quyền `admins.json` và in ra cho tất cả thành viên xem. |
| **Lịch sinh nhật** | `!birthday [ngày/tháng] [tên]` | Lưu sinh nhật thành viên. Tự đếm ngược khi gõ `!birthdays` hoặc `!sns`. | Lưu file `birthdays.json`. Tự chúc mừng sinh nhật lúc 8:00 AM đúng ngày. |
| **Nhắc nhở công việc** | `!remind [time] [tin]` | Hẹn giờ nhắc nhở (VD: `!remind 30p họp nhóm`, `!remind 1.5h đi ngủ`). | Lưu file `reminders.json`. Quét mỗi 30s để gửi tin réo tên người đặt. |
| **Ghi chú nhóm** | `!note [nội dung]` | Lưu thông tin quan trọng. Xem bằng `!notes`, xóa bằng `!delnote [số]`. | Lưu file `notes.json`, phân tách ghi chú theo từng ID nhóm. |
| **Từ khóa auto-reply** | `!setkw [key] → [reply]` | Cài đặt câu trả lời tự động khi tin nhắn chứa từ khóa. Xóa từ khóa bằng `!dkw [key]`. | Lưu file `keywords.json`. Khớp nhanh không qua AI giúp tiết kiệm API. |
| **Streak tương tác** | `!streak` / `!lb` | Đếm số ngày liên tục thành viên gửi tin nhắn. Xem BXH streak nhóm bằng `!lb`. | Lưu file `streaks.json`. Tự động gửi BXH tuần vào 8:05 AM sáng thứ Hai. |

---

## 🔐 Danh sách toàn bộ các lệnh (!menu)

### 👥 Lệnh cho thành viên (Public) — *Hiển thị cho tất cả mọi người*

| Nhóm lệnh | Cú pháp lệnh | Mô tả tính năng | Ví dụ mẫu |
|:---|:---|:---|:---|
| **Trợ giúp** | `!menu` hoặc `!help` | Hiển thị bảng hướng dẫn sử dụng bot public | `!menu` |
| **Trò chơi** | `!xuc [số mặt]` | Đổ xúc xắc ngẫu nhiên | `!xuc 12` |
| | `!coin` | Lật đồng xu lấy Sấp / Ngửa | `!coin` |
| | `!ask [câu hỏi]` | Hỏi Magic 8-Ball để đoán tương lai | `!ask Hôm nay có mưa không?` |
| | `!trivia [chủ đề]` | Bắt đầu trò chơi đố vui trắc nghiệm | `!trivia Khoa học` |
| | `!tra [đáp án]` | Trả lời câu đố trắc nghiệm (A/B/C/D) | `!tra C` |
| | `!skiptrivia` | Bỏ qua câu đố trắc nghiệm hiện tại | `!skiptrivia` |
| **Streak** | `!streak` | Kiểm tra chuỗi ngày nhắn tin liên tiếp của bạn | `!streak` |
| | `!lb` / `!leaderboard` | Xem bảng xếp hạng streak của nhóm chat | `!lb` |
| **Tiện ích** | `!weather [thành phố]` | Tra cứu thời tiết thành phố bất kỳ | `!weather Hà Nội` |
| | `!tintuc` / `!news` | Lấy 5 tin nóng mới nhất từ VnExpress | `!tintuc` |
| | `![ngoại tệ] [số tiền]` | Quy đổi ngoại tệ sang Việt Nam Đồng | `!usd 100` (hoặc `!eur`, `!jpy`...) |
| | `!birthdays` / `!sns` | Xem sinh nhật của các thành viên trong danh sách | `!birthdays` |
| | `!id [@tên]` / `!getid` | Xem chi tiết ID FB, ID E2EE và ID Nhóm | `!id @DoTuyen` |
| | `!admins` / `!listadmins` | Hiển thị danh sách Owner và Admin quản trị của bot | `!admins` |
| **Ghi chú** | `!note [nội dung]` | Lưu ghi chú mới cho nhóm chat | `!note Đóng quỹ trước ngày 5` |
| | `!notes` | Hiển thị danh sách ghi chú của nhóm | `!notes` |

### 🔐 Lệnh dành cho Admin / Owner — *Chỉ hiển thị khi Admin/Owner gọi lệnh*

| Nhóm lệnh | Cú pháp lệnh | Mô tả tính năng | Ví dụ mẫu |
|:---|:---|:---|:---|
| **Quản trị** | `!status` | Xem Uptime bot, RAM, CPU, trạng thái ngủ | `!status` |
| | `!stats` | Xem thống kê tin nhắn và API sử dụng hôm nay | `!stats` |
| | `!sleep` / `!wake` | Tắt hoạt động / Bật hoạt động bot thủ công | `!sleep` |
| | `!whitelist` | Xem các nhóm được hoạt động và nhóm đang chờ | `!whitelist` |
| | `!addgroup [ID]` | Thêm ID nhóm chat vào whitelist hoạt động | `!addgroup 123456789` |
| | `!removegroup [ID]` | Xóa nhóm chat khỏi whitelist | `!removegroup 123456789` |
| | `!nickname [tên]` | Thiết lập/Đổi biệt danh của bot trong nhóm chat này | `!nickname Sói Xám` |
| | `!ban [UID]` / `!unban` | Chặn / Bỏ chặn thành viên sử dụng bot | `!ban 100058418235036` |
| | `!clearhistory` | Xóa sạch bộ nhớ hội thoại AI của nhóm chat | `!clearhistory` |
| | `!setdelay [ms]` | Đặt độ trễ phản hồi (Tránh bị Facebook quét) | `!setdelay 1500` |
| | `!reload` | Tải lại toàn bộ file cấu hình hệ thống | `!reload` |
| | `!logs` | Đọc nhanh 10 dòng log hoạt động gần nhất | `!logs` |
| | `!broadcast [tin]` | Gửi thông báo đến mọi nhóm có trong whitelist | `!broadcast Bot chuẩn bị bảo trì 5p` |
| **Quản lý** | `!remind [t/g] [tin]` | Đặt giờ nhắc nhở (VD: 30p, 1h, 1.5h, 2d...) | `!remind 20p Đi phơi quần áo` |
| | `!reminders` | Xem các nhắc nhở của bạn đang chờ gửi | `!reminders` |
| | `!doanso` / `!doanso stop` | Khởi động / Dừng trò chơi đoán số | `!doanso` |
| | `!vote [Q]? [A]/[B]` | Khởi động cuộc bầu chọn trong nhóm chat | `!vote Trưa nay ăn gì? Bún/Phở` |
| | `!roast [tên]` | AI roast châm biếm gắt mục tiêu chỉ định | `!roast Thế Lộc` |
| | `!tomtat` | AI đọc và tóm tắt nhanh 25 tin nhắn gần nhất | `!tomtat` |
| **Owner** | `!addadmin [UID]` | Cấp quyền Admin cho người dùng khác *(Chỉ Owner)* | `!addadmin 61575069118539` |

---

## 🛠️ Hướng dẫn cài đặt & vận hành

| Bước thực hiện | Lệnh / Thao tác cần làm | Chi tiết chú ý |
|:---|:---|:---|
| **1. Chuẩn bị môi trường** | Tải và cài đặt Node.js phiên bản từ `>= 18.0.0`. Đăng nhập tài khoản Facebook dùng làm bot trên Edge. | Đóng mọi cửa sổ Microsoft Edge trước khi chạy bot để tránh xung đột cổng debug. |
| **2. Cài dependencies** | Mở PowerShell quyền Admin tại thư mục bot, chạy:<br>`npm install` | Cài đặt Puppeteer, Gemini SDK, Groq SDK, Cron scheduler... |
| **3. Cấu hình .env** | Tạo file `.env` tại thư mục gốc, điền `GEMINI_API_KEYS`, `GROQ_API_KEYS`... | Có thể điền nhiều key cách nhau bằng dấu phẩy để tự động xoay tua. |
| **4. Thiết lập PM2** | Chạy lệnh trong PowerShell Admin:<br>`npm install -g pm2 pm2-windows-startup`<br>`pm2-startup install`<br>`pm2 start ecosystem.config.js`<br>`pm2 save` | Đăng ký dịch vụ PM2 tự khởi chạy bot cùng hệ điều hành Windows khi máy bị khởi động lại. |

---

## ⚙️ File cấu hình & Biến môi trường

### File cấu hình phân quyền và Whitelist
- **Phân quyền (`config/admins.json`)**:
  - `owner`: Mảng các UID người dùng là chủ nhân tối cao của bot.
  - `admins`: Mảng các UID người dùng có quyền gọi lệnh admin.
- **Whitelist nhóm (`config/groups.json`)**:
  - `mode`: `"whitelist"` hoặc `"blacklist"`.
  - `active_groups`: Danh sách ID nhóm được bot phản hồi.
  - `group_names`: Bản đồ gán tên thân thiện cho nhóm (VD: `"123": "Nhóm Marula"`).
  - `bot_names`: Bản đồ gán biệt danh riêng cho bot theo từng nhóm chat (VD: `"123": "Gà Con"`). Admin có thể cấu hình trực tiếp từ Messenger bằng lệnh `!nickname [tên]`. Khi nhóm chat được gán biệt danh riêng, bot sẽ tự động xưng hô theo tên đó và chỉ phản hồi khi thành viên gọi đúng tên (hoặc tag bot, hoặc reply tin nhắn của bot) để tối ưu hóa và chống spam.
  - `send_wake_greeting` & `send_sleep_message`: Bật/tắt tự động gửi thông báo khi ngủ/thức dậy.

### Các biến môi trường trong `.env`
| Biến `.env` | Mô tả chi tiết | Ví dụ cấu hình mẫu |
|:---|:---|:---|
| `GEMINI_API_KEYS` | Các API Key Gemini cách nhau bằng dấu phẩy để tự xoay tua. | `key1,key2,key3` |
| `GROQ_API_KEYS` | Các API Key Groq cách nhau bằng dấu phẩy làm fallback dự phòng. | `groqkey1,groqkey2` |
| `SLEEP_HOUR` | Giờ hệ thống bot tự động đi ngủ buổi đêm (GMT+7). | `2` (tức 2:00 AM) |
| `WAKE_HOUR` | Giờ hệ thống bot thức dậy chào ngày mới (GMT+7). | `6` (tức 6:00 AM) |
| `BOT_NAME` | Tên của bot để lọc tin nhắn hoặc xưng hô. | `Gà Con` |

---

## 📁 Cấu trúc thư mục dự án

| Tên thư mục / File | Chức năng kĩ thuật chi tiết |
|:---|:---|
| 📄 `bot.js` | Điểm khởi chạy (Entry point) chính của ứng dụng. |
| 📄 `ecosystem.config.js` | Cấu hình tiến trình PM2 quản lý khởi chạy ẩn nền. |
| 📄 `stop.bat` | File dừng nhanh bot PM2 và giải phóng triệt để các tiến trình Edge kẹt ngầm. |
| 📁 `config/` | Chứa cài đặt hệ thống (`settings.js`), tính cách AI (`personality.js`), danh sách admin (`admins.json`), whitelist nhóm (`groups.json`) và list quotes (`quotes.js`). |
| 📁 `core/` | Chứa logic vận hành trung tâm: điều khiển Edge (`messenger-browser.js`), kết nối AI (`ai.js`), chống spam (`antiBan.js`), quản lý lịch ngủ thức (`scheduler.js`), và các module chức năng (`gameManager.js`, `reminderManager.js`, `funCommands.js`, `streakTracker.js`, `weatherService.js`, `newsService.js`, `birthdayManager.js`, `keywordManager.js`, `notesManager.js`). |
| 📁 `handlers/` | Phân loại tin nhắn đến (`messageHandler.js`) và xử lý các lệnh admin (`commandHandler.js`). |
| 📁 `data/` | Lưu trữ cơ sở dữ liệu file JSON tự động cập nhật: thống kê (`stats.json`), nhắc nhở (`reminders.json`), sinh nhật (`birthdays.json`), từ khóa (`keywords.json`), ghi chú (`notes.json`), streak (`streaks.json`). |

---

## 🚨 Hướng dẫn debug & Xử lý sự cố

| Hiện tượng lỗi | Nguyên nhân khả nghi | Hướng xử lý từng bước |
|:---|:---|:---|
| **Bot không phản hồi tin nhắn** | Bot đang ngủ, hoặc nhóm chat chưa được Whitelist, hoặc tin nhắn không chứa trigger. | - Nhắn `!wake` để bot thức dậy.<br>- Kiểm tra ID nhóm bằng `!scanid` rồi nhắn `!addgroup [ID]` để whitelist.<br>- Nhớ tag `@bot` hoặc dùng biệt danh (`gà`, `gà con`). |
| **Lỗi kẹt Edge / User Data lock** | Microsoft Edge đang chạy thực tế trên máy làm khóa thư mục dữ liệu, hoặc tiến trình kẹt cũ chưa tắt. | - Chạy file `stop.bat` để tắt sạch bot PM2 và tiến trình `msedge.exe` đang khóa dữ liệu.<br>- Đợi 5 giây rồi chạy `start-bot.vbs` hoặc khởi chạy lại PM2. |
| **Báo lỗi "Chưa đăng nhập Facebook"** | Phiên đăng nhập Facebook hết hạn hoặc tài khoản bot bị khóa/checkpoint. | - Chạy file `stop.bat` để dừng bot.<br>- Mở Microsoft Edge thủ công lên, truy cập `facebook.com` đăng nhập lại.<br>- Đóng Edge và chạy lại bot. |

---

<div align="center">
  <sub>Bản quyền phát triển & vận hành thuộc về lập trình viên thiên tài <b>DoTuyen</b> © 2026 · Hệ thống ChickenBot 🐔</sub>
</div>
