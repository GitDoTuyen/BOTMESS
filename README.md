# 🐔 ChickenBot — Facebook Messenger AI Bot

<div align="center">

![ChickenBot Banner](https://img.shields.io/badge/ChickenBot-Facebook%20Messenger%20AI-brightgreen?style=for-the-badge&logo=messenger&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18.0.0-339933?style=for-the-badge&logo=node.js&logoColor=white)
![AI Powered](https://img.shields.io/badge/AI-Gemini%20%7C%20Groq%20%7C%20Grok-4285F4?style=for-the-badge&logo=google&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)
![Author](https://img.shields.io/badge/Tác%20giả-DoTuyen-ff69b4?style=for-the-badge&logo=github&logoColor=white)

**Bot AI thông minh cho Facebook Messenger — tự động trả lời, quản lý nhóm, giải trí và hơn thế nữa.**

</div>

---

## ✨ Tính Năng Nổi Bật

| Nhóm | Tính năng |
|------|-----------|
| 🤖 **AI Chat** | Trả lời thông minh bằng Google Gemini / Groq / Grok-mini, có lịch sử hội thoại theo từng nhóm |
| 🛡️ **Anti-Ban** | Giả lập hành vi người thật: delay ngẫu nhiên, rate limit, giả lập "đang nhập...", ngủ/thức tự động |
| 🎮 **Giải trí** | Đổ xúc xắc, lật coin, Magic 8-Ball, đố vui trắc nghiệm AI, đoán số, khảo sát vote |
| 🔥 **Streak** | Theo dõi chuỗi tương tác hàng ngày, bảng xếp hạng nhóm |
| 📰 **Tin tức & Tỷ giá** | Lấy tin nóng từ VnExpress, đổi ngoại tệ realtime (USD, EUR, JPY, KRW, CNY, GBP) |
| ⛅ **Thời tiết** | Tra cứu thời tiết theo thành phố bất kỳ |
| 🎂 **Sinh nhật** | Quản lý sinh nhật thành viên, tự chúc mừng đúng ngày |
| ⏰ **Nhắc nhở** | Hẹn giờ nhắc nhở theo phút/giờ |
| 📝 **Ghi chú** | Lưu/xem/xóa ghi chú nhanh theo từng nhóm |
| 🔑 **Keyword** | Cài từ khóa auto-reply tùy chỉnh cho từng nhóm |
| 📊 **Thống kê** | Đếm số tin nhắn, lượt gọi API, top user mỗi ngày |
| 📢 **Broadcast** | Gửi thông báo đồng loạt đến tất cả các nhóm |

---

## 🏗️ Kiến Trúc Dự Án

```
Autobot247/
├── bot.js                      # Entry point — khởi động bot
├── ecosystem.config.js         # PM2 config (chạy nền)
│
├── core/                       # Lõi xử lý chính
│   ├── messenger-browser.js    # Kết nối Messenger qua Puppeteer (Browser Mode)
│   ├── messenger.js            # Kết nối qua fca-unofficial (dự phòng)
│   ├── ai.js                   # Giao tiếp với Gemini / Groq AI, quản lý lịch sử
│   ├── scheduler.js            # Lịch ngủ/thức, broadcast theo giờ
│   ├── antiBan.js              # Rate limit, cooldown, chống spam
│   ├── statsTracker.js         # Thống kê hàng ngày
│   ├── streakTracker.js        # Theo dõi streak tương tác
│   ├── reminderManager.js      # Quản lý nhắc nhở
│   ├── birthdayManager.js      # Quản lý sinh nhật
│   ├── gameManager.js          # Đoán số, vote khảo sát
│   ├── funCommands.js          # Xúc xắc, coin, 8-ball, trivia AI
│   ├── weatherService.js       # Dịch vụ thời tiết
│   ├── newsService.js          # Tin tức VnExpress + tỷ giá
│   ├── keywordManager.js       # Auto-reply theo keyword
│   ├── notesManager.js         # Ghi chú nhóm
│   └── logger.js               # Ghi nhật ký (winston)
│
├── handlers/                   # Xử lý sự kiện
│   ├── commandHandler.js       # Phân tích & xử lý lệnh !
│   ├── messageHandler.js       # Xử lý tin nhắn thông thường
│   └── replyFormatter.js       # Format phản hồi
│
├── config/                     # Cấu hình
│   ├── settings.js             # Cài đặt chung (delay, rateLimit, AI...)
│   ├── personality.js          # System prompt & tính cách bot
│   ├── admins.json             # Danh sách Owner & Admin (gitignored)
│   ├── groups.json             # Whitelist nhóm được phép (gitignored)
│   └── quotes.js               # Câu trích dẫn ngẫu nhiên
│
├── data/                       # Dữ liệu runtime (gitignored)
│   ├── appstate.json           # Cookie session Messenger
│   ├── conversation.json       # Lịch sử hội thoại AI
│   └── stats.json              # Số liệu thống kê
│
├── tools/                      # Công cụ debug & tiện ích
│   ├── extract-cookies.js      # Trích xuất cookie từ browser
│   ├── test-bot.js             # Test gửi tin nhắn
│   └── ...                     # Nhiều tool debug khác
│
└── logs/                       # Nhật ký hoạt động (gitignored)
```

---

## 🚀 Cài Đặt & Khởi Chạy

### Yêu cầu hệ thống
- **Node.js** >= 18.0.0
- **npm** >= 8.0.0
- Tài khoản Facebook Messenger

### Bước 1: Clone & Cài dependencies

```bash
git clone https://github.com/GitDoTuyen/BOTMESS.git
cd BOTMESS
npm install
```

### Bước 2: Cấu hình `.env`

Tạo file `.env` ở thư mục gốc (xem `.env.example` nếu có):

```env
# === BẮT BUỘC ===
GEMINI_API_KEYS=your_key1,your_key2,your_key3
# Lấy miễn phí tại: https://aistudio.google.com/app/apikey

# === THÔNG TIN BOT ===
BOT_NAME=ChickenBot
OWNER_NAME=YourName
TIMEZONE=Asia/Ho_Chi_Minh

# === LỊCH NGỦ/THỨC (GMT+7) ===
SLEEP_HOUR=2
WAKE_HOUR=6

# === AI (TÙY CHỌN) ===
GROQ_API_KEY=your_groq_key

# === ANTI-BAN (TÙY CHỌN) ===
MIN_DELAY_MS=2000
MAX_DELAY_MS=8000
MAX_REPLIES_PER_HOUR=50
```

### Bước 3: Lấy Cookie Messenger

```bash
# Cài Chrome extension EditThisCookie hoặc dùng tool có sẵn:
node tools/extract-cookies.js
```

Lưu cookie vào `data/appstate.json`.

### Bước 4: Cấu hình Admin & Nhóm

**`config/admins.json`** — Thêm UID Facebook của bạn:
```json
{
  "owner": ["YOUR_FACEBOOK_UID"],
  "admins": []
}
```

**`config/groups.json`** — Cấu hình whitelist nhóm:
```json
{
  "mode": "whitelist",
  "active_groups": ["GROUP_THREAD_ID"],
  "group_names": {
    "GROUP_THREAD_ID": "Tên nhóm"
  }
}
```

> 💡 **Lấy ID nhóm**: Nhắn `!id` trong nhóm chat để bot trả về Thread ID.

### Bước 5: Chạy Bot

```bash
# Chạy thường
npm start

# Chạy với auto-reload (dev mode)
npm run dev

# Chạy nền với PM2
pm2 start ecosystem.config.js
pm2 logs ChickenBot
```

---

## 📋 Danh Sách Lệnh

### 👥 Lệnh Công Khai (Mọi thành viên)

#### 🎮 Trò chơi & Giải trí
| Lệnh | Mô tả |
|------|-------|
| `!xuc [số mặt]` | Đổ xúc xắc (mặc định 6 mặt) |
| `!coin` | Lật đồng xu Sấp/Ngửa |
| `!ask [câu hỏi]` | Hỏi Magic 8-Ball đoán tương lai |
| `!trivia [chủ đề]` | Câu hỏi đố vui trắc nghiệm do AI tạo |
| `!tra [A/B/C/D]` | Trả lời câu đố đang mở |

#### 🔥 Streak & Bảng xếp hạng
| Lệnh | Mô tả |
|------|-------|
| `!streak` | Xem chuỗi tương tác liên tiếp của bạn |
| `!lb` / `!leaderboard` | Bảng xếp hạng streak của nhóm |

#### ⛅ Tiện ích hàng ngày
| Lệnh | Mô tả |
|------|-------|
| `!weather [thành phố]` | Thời tiết realtime |
| `!tintuc` | Tin nóng mới nhất từ VnExpress |
| `!usd [số tiền]` | Đổi USD → VND (hoặc `!eur`, `!jpy`, `!krw`, `!cny`, `!gbp`) |
| `!birthdays` / `!sns` | Xem sinh nhật các thành viên |
| `!id [@tên]` | Lấy ID Facebook/E2EE của bạn hoặc người được tag |
| `!admins` | Xem danh sách Owner & Admin |
| `!menu` / `!help` | Xem danh sách tất cả lệnh |

#### 📝 Ghi chú nhóm
| Lệnh | Mô tả |
|------|-------|
| `!note [nội dung]` | Lưu ghi chú nhanh cho nhóm |
| `!notes` | Xem tất cả ghi chú của nhóm |

---

### 🔐 Lệnh Admin & Owner

#### ⚙️ Quản lý Bot
| Lệnh | Mô tả |
|------|-------|
| `!status` | Trạng thái hệ thống (Uptime, Cooldown, Rate limit) |
| `!stats` | Thống kê ngày (tin nhắn, API calls, top user) |
| `!sleep` / `!wake` | Tắt/Bật bot thủ công |
| `!setdelay [ms]` | Đặt độ trễ phản hồi |
| `!clearhistory` | Xóa lịch sử hội thoại AI |
| `!reload` | Tải lại file cấu hình |
| `!logs` | Xem 10 dòng nhật ký gần nhất |
| `!broadcast [tin]` | Gửi thông báo đến tất cả nhóm |

#### 👥 Quản lý nhóm & thành viên
| Lệnh | Mô tả |
|------|-------|
| `!whitelist` / `!groups` | Xem danh sách nhóm được phép |
| `!addgroup [ID]` | Thêm nhóm vào whitelist |
| `!removegroup [ID]` | Xóa nhóm khỏi whitelist |
| `!nickname [tên]` | Đặt biệt danh bot riêng cho nhóm này |
| `!ban [UID]` | Chặn thành viên |
| `!unban [UID]` | Bỏ chặn thành viên |

#### ⏰ Nhắc nhở & Quản trị
| Lệnh | Mô tả |
|------|-------|
| `!remind [t/g] [nội dung]` | Hẹn giờ nhắc nhở (VD: `!remind 30p Họp nhóm`) |
| `!reminders` | Xem nhắc nhở đang chờ |
| `!doanso [stop]` | Bắt đầu/Dừng game đoán số 1–100 |
| `!vote [Câu hỏi]? A/B/C` | Tạo khảo sát (tự đóng sau 60s) |
| `!roast [tên]` | AI roast cực gắt theo phong cách Gen Z |
| `!tomtat` | AI tóm tắt 25 tin nhắn gần nhất |
| `!birthday [ngày/tháng] [tên]` | Thêm sinh nhật thành viên |
| `!setkw [kw] → [trả lời]` | Cài keyword auto-reply cho nhóm |
| `!keywords` | Xem danh sách keyword của nhóm |

#### 👑 Lệnh Owner only
| Lệnh | Mô tả |
|------|-------|
| `!addadmin [UID]` | Cấp quyền Admin mới |

---

## 🛡️ Hệ Thống Anti-Ban

Bot sử dụng nhiều kỹ thuật để tránh bị Facebook phát hiện là bot:

- **Random delay**: Mỗi phản hồi có độ trễ ngẫu nhiên 2–8 giây
- **Typing indicator**: Giả lập "đang nhập..." trước khi gửi
- **Rate limiting**: Tối đa 50 reply/giờ, tự cooldown 5 phút khi vượt ngưỡng
- **Random skip**: 2% xác suất bỏ qua tin nhắn ngẫu nhiên (như người thật)
- **Sleep schedule**: Tự động ngủ lúc 2:00 AM, thức lúc 6:00 AM
- **Session rotation**: Tự động xoay vòng session sau mỗi 6 giờ

---

## 🤖 Cấu Hình AI

Bot hỗ trợ đa AI với **multi-key rotation** để tránh hết quota:

| Provider | Model | Mục đích |
|----------|-------|----------|
| Google Gemini | `gemini-1.5-flash` | Chat chính |
| Groq | `groq-sdk` | Dự phòng tốc độ cao |
| xAI | `grok-3-mini` | Phản hồi thông minh |

Cài nhiều Gemini API key để không bao giờ bị lỗi quota:
```env
GEMINI_API_KEYS=key1,key2,key3,key4
```

---

## 🔧 Các Công Cụ Debug

```bash
# Kiểm tra cookie còn hiệu lực không
node tools/check-cookie.js

# Test gửi tin nhắn
node tools/test-bot.js

# Xem tên bot trong nhóm
node tools/get-bot-name.js

# Lấy appstate từ browser
node tools/get-appstate.js

# Dump DOM để debug
node tools/dump-messenger-dom.js
```

---

## 📦 Dependencies Chính

| Package | Mục đích |
|---------|----------|
| `puppeteer-core` | Browser automation — kết nối Messenger |
| `@google/generative-ai` | Gemini AI API |
| `groq-sdk` | Groq AI API |
| `openai` | OpenAI/xAI API |
| `@xaviabot/fca-unofficial` | Messenger API (dự phòng) |
| `node-cron` | Cron jobs (lịch ngủ/thức, sinh nhật) |
| `moment-timezone` | Xử lý múi giờ GMT+7 |
| `winston` | Logging |
| `axios` + `cheerio` | Scrape tin tức, tỷ giá |
| `chalk` | Terminal colorful output |

---

## ⚠️ Lưu Ý Quan Trọng

> **Sử dụng bot Facebook trái với Điều khoản Dịch vụ của Meta.** Dự án này chỉ phục vụ mục đích học tập và nghiên cứu. Người dùng tự chịu trách nhiệm về việc sử dụng.

- **KHÔNG** chia sẻ file `.env`, `appstate.json`, `admins.json`, `groups.json`
- **KHÔNG** chạy quá nhiều bot trên cùng một IP
- **NÊN** dùng tài khoản phụ, không dùng tài khoản chính
- **NÊN** cài 3+ Gemini API key để đảm bảo không bị gián đoạn

---

## 📄 License

MIT License — xem file [LICENSE](LICENSE) để biết thêm chi tiết.

---

<div align="center">

Made with 🐔 & ❤️ by **[DoTuyen](https://github.com/GitDoTuyen)**

**ChickenBot** — *Facebook Messenger AI Bot* | © 2026 DoTuyen

</div>
