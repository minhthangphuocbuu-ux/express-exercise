function notFound(req, res) {
  res.status(404).json({ message: 'Không tìm thấy route' });
}

function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Body không phải JSON hợp lệ' });
    return;
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ message: 'Ảnh tối đa 1MB' });
    return;
  }
  if (err.name === 'MulterError' || err.status === 400) {
    res.status(400).json({ message: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ message: 'Lỗi server' });
}

module.exports = { notFound, errorHandler };
