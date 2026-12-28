# YÊU CẦU CHUẨN HÓA TÀI NGUYÊN ĐẦU VÀO (3D / AR · TOUR 360° · HÌNH ẢNH)
**Dự án:** CANTHO GREEN EXPO 2027 — Triển lãm Số 3D · AR · 360°  
**Mục đích:** Thống nhất định dạng bàn giao **gọn nhất, tối ưu nhất và hiển thị sắc nét nhất** trên mọi thiết bị (iPhone, Android, iPad, điện thoại gập, PC) khi hàng nghìn khách tham quan trong nước & quốc tế quét mã QR tại sự kiện.

---

## 1. Tóm tắt nhanh các file cần bàn giao

> **Nguyên tắc:** Không cần bàn giao file thiết kế gốc (`.fbx`, `.obj`, `.blend`, `.max`, `.c4d`, `.raw`, `.psd` hay folder texture rời). Chỉ cần xuất đúng các định dạng thành phẩm dưới đây để đưa trực tiếp lên hệ thống.

| Hạng mục | Định dạng yêu cầu | Mức độ | Mục đích sử dụng |
| :--- | :--- | :---: | :--- |
| **Mô hình 3D (Web & Android AR)** | **`.glb`** (1 file duy nhất, đã gộp texture) | **Bắt buộc** | Hiển thị 3D xoay 360° trên mọi trình duyệt (iPhone, Android, PC) và mở AR trên Android |
| **Mô hình AR cho iPhone/iPad** | **`.usdz`** (1 file duy nhất) | **Khuyến nghị mạnh** | Mở AR Quick Look trên iPhone/iPad tức thì, giữ chuẩn màu & kích thước thật, không bị đơ Safari |
| **Ảnh đại diện (Sản phẩm / Khu 360°)** | **`.webp`** hoặc **`.png` / `.jpg`** | **Bắt buộc** | Hiển thị thẻ sản phẩm, ảnh chờ (poster) trước khi tải 3D. *(Hệ thống Admin tự động tối ưu sang WebP)* |
| **Tour 360°** | **Link Embed HTTPS** *(ưu tiên)* hoặc **Gói HTML5 `.zip`** | **Bắt buộc** | Hiển thị không gian tham quan ảo 360° trực tiếp trong trang triển lãm |
| **Nội dung & Thuyết minh** | **Văn bản Tiếng Việt** (Word / Sheet) | **Bắt buộc** | Hệ thống Admin tự động dịch chuẩn sang Tiếng Anh (AI) và tự tạo giọng đọc MP3 song ngữ VI/EN |

---

## 2. Yêu cầu chi tiết cho Mô hình 3D / AR

### 2.1. Định dạng xuất file
1. **File `.glb` (glTF 2.0 Binary) — Bắt buộc:**
   - Gộp toàn bộ hình khối + vật liệu + ảnh texture vào **1 file `.glb` duy nhất**.
   - **Không dùng** `.gltf` rời (có kèm `.bin` và thư mục texture riêng).
2. **File `.usdz` (Universal Scene Description) — Khuyến nghị mạnh:**
   - Xuất song song cùng tỉ lệ, cùng góc nhìn và vật liệu với bản `.glb`.
   - *Lý do:* Nếu thiếu `.usdz`, iPhone vẫn xem được 3D trên web nhưng khi bấm **Xem AR** trình duyệt Safari phải tự chuyển đổi `.glb → .usdz` tại máy khách — với các sản phẩm nặng (> 10 MB) sẽ gây chậm, sai màu hoặc văng trình duyệt trên iPhone.

### 2.2. Chuẩn kỹ thuật để hiển thị nét & đặt AR đúng kích thước thật
Để khi khách quét QR đặt sản phẩm ra bàn/sàn nhà không bị lệch trục, bay lơ lửng hay sai kích cỡ, đội thiết kế 3D cần đảm bảo:

| Thông số | Tiêu chuẩn yêu cầu | Ghi chú |
| :--- | :--- | :--- |
| **Tỉ lệ kích thước (Scale)** | **Đúng kích thước thật ngoài đời** (`1 unit = 1 mét`) | VD: Chậu cây cao 45 cm → chiều cao model = `0.45 m` |
| **Tâm & mặt đáy (Pivot / Origin)** | Đặt tâm đáy chạm mặt sàn **`Y = 0`**, giữa **`X = 0, Z = 0`** | Tránh vật thể bị lơ lửng hoặc chìm xuống sàn khi mở AR |
| **Hướng mặt trước** | Mặt chính diện hướng về **`+Z`** | Mở lên khách thấy ngay mặt đẹp nhất của sản phẩm |
| **Số đa giác (Triangles)** | Khuyến nghị **`30,000 – 100,000 tris`** *(tối đa `150,000 tris`)* | Đảm bảo xoay mượt 60fps trên điện thoại tầm trung |
| **Vật liệu (Materials)** | Chuẩn **PBR Metallic-Roughness** (Albedo, Roughness, Metallic, Normal, AO) | Phải bake từ V-Ray / Corona / Arnold sang PBR chuẩn glTF; tránh shader độc quyền |
| **Độ phân giải Texture** | **`2048 × 2048 px` (2K)** sắc nét *(tối đa 4K cho sản phẩm chủ lực)* | Ưu tiên nén ảnh texture bên trong ở dạng **WebP / JPEG 85–90%** (PNG chỉ dùng khi cần kênh trong suốt Alpha) |
| **Dung lượng file mục tiêu** | **`.glb`: `5 – 15 MB`** *(tối đa `25 MB`)*<br>**`.usdz`: `5 – 20 MB`** *(tối đa `30 MB`)* | Đảm bảo tải nhanh trong 2–4 giây qua 4G/Wi-Fi đông người tại hội chợ |

### 2.3. Bước kiểm tra nhanh trước khi bàn giao (30 giây)
Đội thiết kế kéo thả file `.glb` vào công cụ chính chủ của Google tại **https://modelviewer.dev/editor/** để kiểm tra:
- Vật thể đứng thẳng, mặt chính diện quay về phía người xem, đáy chạm mặt phẳng.
- Ánh sáng, màu sắc, độ bóng/nhám không bị tối đen hay cháy sáng.
- Kích thước hiển thị (Dimensions) đúng với kích thước thật của sản phẩm.

---

## 3. Yêu cầu chi tiết cho Tour 360° (Không gian Triển lãm ảo)

Hệ thống hỗ trợ **2 phương án** (chọn 1 trong 2 tùy công cụ đội dựng 360° đang dùng — **Panoee, 3DVista, Kuula, Matterport, Pano2VR, Krpano**):

### Phương án A — Gửi Link Nhúng (Embed URL) *(Khuyến nghị ưu tiên — Nhanh & Ổn định nhất)*
Áp dụng khi đơn vị quay dựng đã có tài khoản hosting trên **Panoee / Kuula / 3DVista Cloud / Matterport**:
- Chỉ cần cung cấp **đường dẫn HTTPS công khai** (VD: `https://tour.panoee.net/ten-khu-vuc`).
- **Yêu cầu cấu hình trên nền tảng 360°:**
  - Bật chế độ **Public** và cho phép nhúng `<iframe>` trên domain `https://canthogreenexpo.com` (không khóa `X-Frame-Options: DENY`).
  - Tắt thanh quảng cáo / watermark thừa của bên thứ 3 nếu có gói Pro.
  - Bật chế độ **Auto-load / Multi-resolution tiles** để điện thoại tải nhanh từng mảnh ảnh siêu nét mà không ngốn RAM.
  - Nếu tour có hotspot văn bản/biển chỉ dẫn bên trong, ưu tiên gọn gàng hoặc song ngữ **Việt – Anh** (vì có khách quốc tế).

### Phương án B — Bàn giao Gói HTML5 Web Package (`.zip`) *(Tự host trên Cloudflare R2 của dự án)*
Áp dụng khi muốn **chủ động 100% hạ tầng, không phụ thuộc server ngoài** (từ **3DVista, Pano2VR, Krpano, Panoee Export**):
- Xuất ở định dạng **HTML5 / Web Export**, nén thành **1 file `.zip`** cho mỗi khu vực.
- **Cấu trúc bắt buộc bên trong file `.zip`:**
  - File **`index.html`** nằm ngay ở thư mục gốc của file `.zip` (hoặc tối đa trong 1 thư mục con duy nhất).
  - Toàn bộ đường dẫn tài nguyên bên trong (`js/`, `css/`, `tiles/`, `media/`) phải là **đường dẫn tương đối** (không hardcode `http://localhost` hay domain riêng).
  - Không chứa file thực thi server (`.php`, `.exe`, `.sh`).
- **Chuẩn ảnh Panorama bên trong gói:**
  - Chụp/render ảnh gốc **8K – 12K** (tỷ lệ `2:1`, Equirectangular), **nhưng khi xuất Web bắt buộc bật Multi-Resolution Tiling** (chia ô vuông theo mức zoom) ở định dạng **`.webp` hoặc `.jpg` chất lượng 80–85%**.
  - **Không** xuất 1 file ảnh Panorama đơn lẻ 50–100 MB (sẽ làm iPhone crash vì tràn bộ nhớ GPU).
  - Tổng dung lượng gói `.zip` khuyến nghị: **`30 – 150 MB` / khu vực** *(tối đa `300 MB`)*.
  - Ảnh tĩnh / video nhúng trong tour (nếu có): video nén `.mp4` (H.264, `≤ 1080p`, bitrate vừa phải).

---

## 4. Yêu cầu cho Ảnh đại diện & Nội dung sản phẩm

### 4.1. Ảnh đại diện (Sản phẩm & Khu 360°)
- **Tỷ lệ khung hình:** `4:3` hoặc `16:9` (ngang), khuyến nghị độ phân giải **`1600 × 1200 px`** hoặc **`1920 × 1080 px`**.
- **Định dạng:** `.webp`, `.png` hoặc `.jpg` (chất lượng cao, ảnh sáng rõ, không dính chữ/watermark đè lên ảnh).
- **Dung lượng:** `< 5 MB / ảnh` (hệ thống Admin sẽ tự động nén tối ưu sang `.webp` khi upload).

### 4.2. Nội dung văn bản & Thuyết minh (File Excel / Google Sheet)
Với mỗi sản phẩm hoặc khu vực 360°, chỉ cần chuẩn bị **Tiếng Việt** theo các cột sau *(hệ thống Admin có tích hợp AI tự dịch chuẩn sang Tiếng Anh và tự tạo file âm thanh thuyết minh MP3 cho cả 2 ngôn ngữ)*:
1. **Tên sản phẩm / Tên khu vực**
2. **Danh mục** *(Nông nghiệp xanh / Sinh thái & Làng hoa / Trà đạo & Mỹ nghệ / Di sản Tây Đô)*
3. **Xuất xứ / Địa điểm** *(VD: Huyện Phong Điền, TP. Cần Thơ)*
4. **Đơn vị sản xuất / Chủ thể** & **Chứng nhận** *(VD: OCOP 4 sao, VietGAP — nếu có)*
5. **Kích thước thực tế** *(VD: `35 cm × 35 cm × 45 cm`)*
6. **Mô tả ngắn** *(1–2 câu súc tích hiển thị ngoài thẻ)*
7. **Câu chuyện sản phẩm** *(1–2 đoạn ngắn giới thiệu giá trị, chất liệu, quy trình xanh)*
8. **Kịch bản thuyết minh** *(~60–120 từ, văn phong tự nhiên để đọc thành tiếng trong 30–60 giây)*

---

## 5. Quy chuẩn đặt tên file & Thư mục bàn giao

- Dùng **chữ thường, không dấu tiếng Việt, không khoảng trắng**, phân tách bằng dấu gạch ngang `-`.
- Nhóm mỗi sản phẩm vào 1 thư mục riêng để bàn giao qua Google Drive / NAS:

```text
BAN_GIAO_TAI_NGUYEN_EXPO_2027/
├── 01_san-pham-3d/
│   ├── chau-cay-kieng-phong-dien/
│   │   ├── chau-cay-kieng-phong-dien.glb          # Bắt buộc (Web 3D + Android AR)
│   │   ├── chau-cay-kieng-phong-dien.usdz         # Khuyến nghị (iPhone/iPad AR)
│   │   └── poster.png                             # Ảnh đại diện (4:3 hoặc 16:9)
│   └── den-may-tre-dan/
│       ├── den-may-tre-dan.glb
│       ├── den-may-tre-dan.usdz
│       └── poster.jpg
├── 02_tour-360/
│   ├── links-tour-360.txt                         # Nếu dùng Phương án A (Link Embed)
│   ├── khu-01-khong-gian-xanh.zip                 # Nếu dùng Phương án B (Gói HTML5)
│   └── khu-01-thumbnail.jpg                       # Ảnh đại diện khu vực
└── 03_noi-dung-san-pham.xlsx                      # Bảng thông tin & kịch bản thuyết minh (VI)
```

---

## 6. Checklist nghiệm thu nhanh trước khi gửi

- [ ] Mỗi sản phẩm có đủ **`.glb`** (đã test mở ngon trên `modelviewer.dev/editor`) và **`.usdz`** (đã test mở AR trên iPhone nếu có).
- [ ] Mô hình đúng kích thước thật (`1 unit = 1m`), đáy chạm sàn (`Y = 0`), mặt chính hướng `+Z`.
- [ ] Dung lượng `.glb` nằm trong khoảng `5 – 15 MB`, không bị thiếu texture hoặc đen bề mặt.
- [ ] Mỗi khu Tour 360° có **Link Embed HTTPS** (mở được trong `iframe`) **hoặc** gói **HTML5 `.zip`** có sẵn `index.html` ở gốc và đã chia tiles multi-resolution.
- [ ] Mỗi sản phẩm và khu 360° đều có **1 ảnh đại diện rõ nét** + **nội dung Tiếng Việt** đi kèm.
