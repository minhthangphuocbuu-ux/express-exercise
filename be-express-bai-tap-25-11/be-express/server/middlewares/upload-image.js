const fs = require('fs');
const path = require('path');
const multer = require('multer');

// Ảnh lưu trong server/uploads/, mở ra ngoài bằng express.static (xem app.js).
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Tên file phải giữ đúng phần mở rộng để express.static trả đúng Content-Type.
const ALLOWED_TYPES = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, `${req.params.id}-${Date.now()}${ALLOWED_TYPES[file.mimetype]}`),
});

function fileFilter(req, file, cb) {
  if (!ALLOWED_TYPES[file.mimetype]) {
    const error = new Error('Chỉ nhận ảnh png, jpg, gif, webp');
    error.status = 400;
    cb(error);
    return;
  }
  cb(null, true);
}

// Body multipart/form-data chỉ đọc được bằng Multer; express.json() bỏ qua nó.
// File nhận ở field "image", tối đa 1MB.
module.exports = multer({
  storage,
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter,
}).single('image');
