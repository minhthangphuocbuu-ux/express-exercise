const path = require('path');
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const { notFound, errorHandler } = require('./middlewares/error-handler');
const productRoutes = require('./routes/product-routes');
const orderRoutes = require('./routes/order-routes');
const reportRoutes = require('./routes/report-routes');

const app = express();

app.use(morgan('dev'));
// Chỉ đúng một origin được gọi API: viết dạng chuỗi thì cors gắn header cho mọi request,
// dạng hàm thì chỉ gắn khi origin khớp.
const ALLOWED_ORIGIN = 'http://localhost:5173';

app.use(cors({ origin: (origin, callback) => callback(null, origin === ALLOWED_ORIGIN) }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/products', productRoutes);
app.use('/orders', orderRoutes);
app.use('/reports', reportRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
