# GHI CHÉP – BÀI TẬP 25/11: EXPRESS CORE

Máy chạy: Node v26.12.1, Express 5.3.x, MongoDB (npm run db). Database `express-thang`.

## Bài 1 – săn 5 bug

Bắt đầu: `PASS 9, FAIL 9`. Kết thúc: `PASS 18, FAIL 0`, `node so-sanh.js` in `Giống 16, khác 0`.

9 bước FAIL nhưng chỉ 5 bug. Bảng dò (số dòng là của bản gốc trước khi sửa):

| Bước FAIL | Em đoán | Dừng ở file:dòng | Sửa ở file:dòng | Cũ -> mới |
|---|---|---|---|---|
| 2. `GET /products/count` trả 404 "Không có product này" | Request khớp route `/:id` trước, `id = "count"` nên controller đi tìm product tên `count` | `server/routes/product-routes.js:8` | `server/routes/product-routes.js:8-9` | `/'/:id'` đứng trước `/'/count'` -> `/count` lên trước `/:id` |
| 7. `POST /products` trả 400 "Body phải là một object" | `req.body` là `undefined`: body chỉ được parse sau khi route đã trả lời, vì `express.json()` đăng ký sau các route | `server/app.js:15` | `server/app.js:11` | `app.use(express.json())` sau 3 dòng `app.use('/...')` -> chuyển lên ngay sau `app.use(logRequest)` |
| 8. `POST /products` thiếu stock trả sai message | Cùng nguyên nhân bước 7: `req.body` rỗng nên hỏng ở kiểm tra "body là object" trước khi tới kiểm tra thiếu field | `server/app.js:15` | `server/app.js:11` | như trên |
| 9. body JSON hỏng trả HTML `400 <!DOCTYPE html>` | Body parser có ném lỗi `entity.parse.failed` nhưng error middleware chỉ khai báo 3 tham số nên Express coi là middleware thường, không nhận ra để xử lý; request rơi xuống error mặc định của Express (trả HTML) | `server/middlewares/error-handler.js:5` | `server/middlewares/error-handler.js:5` | `function errorHandler(err, req, res)` -> `(err, req, res, next)` |
| 10. `DELETE /products/1` không token: trả 401 mà Bút bi vẫn bị xoá | Middleware gửi 401 nhưng không `return`, vẫn chạy tiếp `next()` nên controller vẫn xoá (đúng response 401 nhưng DB đã đổi; terminal server có `ERR_HTTP_HEADERS_SENT`) | `server/middlewares/require-token.js:6` | `server/middlewares/require-token.js:6` | `res.status(401).json(...)` -> `return res.status(401).json(...)` |
| 12. `PATCH /products/11/stock` `change: -100` trả 400 "change phải là số nguyên" | `req.body` chưa được parse (cùng bug bước 7) nên `body.change` là `undefined` | `server/app.js:15` | `server/app.js:11` | như bước 7 |
| 13. `POST /orders` DH-900 trả 400 "Body phải là một object" | Như bước 7: order controller đọc `req.body.items` trên body rỗng | `server/app.js:15` | `server/app.js:11` | như bước 7 |
| 14. `POST /orders` trùng mã DH-201 không trả 409 | Như bước 7: không có body thì không vào tới chỗ kiểm tra trùng `code` | `server/app.js:15` | `server/app.js:11` | như bước 7 |
| 15. `GET /orders/201` có token trả 404 "Không tìm thấy route" | Router đã mount ở `/orders` mà route khai báo thêm `/orders/:id` -> đường dẫn thật là `/orders/orders/:id` | `server/routes/order-routes.js:10` | `server/routes/order-routes.js:10` | `router.get('/orders/:id', ...)` -> `router.get('/:id', ...)` |

Lệnh kiểm chứng:

```
node kiem-tra.js     -> PASS 18, FAIL 0.
node so-sanh.js      -> Giống 16, khác 0.
```

## Bài 2 – Morgan, Multer, express.static, CORS

`node kiem-tra-btvn.js`: lúc đầu `PASS 2, FAIL 7`, sau khi làm `PASS 9, FAIL 0`.
Sau mỗi phần `node kiem-tra.js` vẫn `PASS 18, FAIL 0`.

### 1. Morgan – log request

- Format `dev` in: **method, url, status (tô màu theo status), thời gian xử lý (ms), và độ dài body (content-length)**. `logRequest` cũ chỉ in method và url.
- Morgan in **sau khi response đã gửi xong**: nó gắn listener vào sự kiện `finish` của `res` (và `close` khi client ngắt giữa chừng), nên lúc in mới đọc được `res.statusCode`, header `Content-Length` và tổng thời gian. Vì thế nó biết status.
- Việc làm: thay `app.use(logRequest)` bằng `app.use(morgan('dev'))`, xoá `middlewares/log-request.js`.
- Kết quả thật trong terminal server: `GET /products 200 15.832 ms - 876`, `POST /products/<id>/image 401 2.588 ms - 44`.

### 2. Multer – upload ảnh cho product

- Body gửi file **không phải JSON** mà là `multipart/form-data` (có `boundary`, các part nhị phân). `express.json()` chỉ đọc khi `Content-Type: application/json`, gặp multipart thì bỏ qua nên `req.body` rỗng — phải có middleware đọc multipart; Multer làm việc đó và đặt file vào `req.file`.
- Multer báo lỗi bằng cách gọi `next(err)`: lỗi quá dung lượng là `MulterError` với `code = 'LIMIT_FILE_SIZE'`, lỗi sai loại file do `fileFilter` tự tạo. Lỗi đó đi **tới error middleware đặt cuối** (`error-handler.js`), ở đó trả `400` + JSON `message`; không sửa thì client nhận 500.
- Multer ghi file **trước khi controller chạy**, nên product không tồn tại thì file đã nằm trong `server/uploads/`. Controller phải tự `fs.rmSync(req.file.path)` rồi mới trả 404 (bước 6 kiểm tra `uploads/` không tăng file nào).
- Việc làm: `server/middlewares/upload-image.js` (diskStorage vào `server/uploads/`, `limits.fileSize = 1MB`, `fileFilter` chỉ nhận `image/png`, `image/jpeg`, `image/gif`, `image/webp`, field `image`) + route `POST /products/:id/image` (qua `requireToken` như `POST /products`) + controller ghi `imageUrl = /uploads/<tên file>` vào product.

### 3. express.static – mở ảnh vừa upload

- `express.static(folder)` trả file thẳng từ folder, **không qua controller, không cần token**; Content-Type lấy theo phần mở rộng của file (`.png` -> `image/png`). Vì vậy tên file do Multer đặt phải giữ đúng đuôi.
- Đặt `app.use('/uploads', express.static(...))` **trước** `notFound`, nếu không mọi request `/uploads/...` sẽ rơi vào 404.
- Kết quả: `GET /uploads/<file>.png` trả 200, `Content-Type image/png`, đúng từng byte đã gửi (bước 2).

### 4. CORS – chỉ cho `http://localhost:5173`

- Server **chỉ gửi header** `Access-Control-Allow-Origin`, **trình duyệt mới là bên chặn**. Nên origin lạ vẫn nhận `200` khi gọi bằng curl nhưng trình duyệt không cho JS đọc body.
- Preflight: trình duyệt gửi `OPTIONS` trước `POST` có `Authorization`/`Content-Type`; server phải trả `204` + `Allow-Origin` + `Allow-Methods` (có `POST`) + `Allow-Headers` (có `authorization`, `content-type`). Middleware `cors()` làm việc này và trả lời luôn, không đi vào route.
- Viết `origin: 'http://localhost:5173'` dạng **chuỗi** thì `cors` gắn header cho **mọi** request (bước 8 FAIL: origin 4000 vẫn nhận `Allow-Origin: ...5173`). Phải dùng dạng **hàm**: chỉ trả `true` khi origin khớp, ngược lại `false` -> không có header.

## Ghi chú môi trường

- `.env` (không commit): `MONGO_URL=mongodb://127.0.0.1:27017`, `DB_NAME=express-thang`.
- Chạy: `npm run db` (terminal 1) -> `node server/server.js` (terminal 2) -> `node kiem-tra.js`, `node kiem-tra-btvn.js`.
- Muốn chạy `so-sanh.js` thì bật thêm server Node thuần: `PORT=3001 node node-thuan/server.js` (PowerShell: `$env:PORT=3001; node node-thuan/server.js`).
