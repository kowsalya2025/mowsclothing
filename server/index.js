const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const storefrontRoutes = require('./routes/storefront');
const productRoutes = require('./routes/products');
const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const engagementRoutes = require('./routes/engagement');
const adminRoutes = require('./routes/admin');
const sitemapRoutes = require('./routes/sitemap');
const { sendError } = require('./helpers/auth');

const app = express();

app.use(cors());
app.use(
  express.json({
    limit: '4mb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));

app.use(sitemapRoutes);

// API routes under /api (plus direct fallback for serverless rewrites)
const apiRouter = express.Router();
apiRouter.use(storefrontRoutes);
apiRouter.use(productRoutes);
apiRouter.use(authRoutes);
apiRouter.use(orderRoutes);
apiRouter.use(engagementRoutes);
apiRouter.use(adminRoutes);
apiRouter.use((req, res) => sendError(res, `Endpoint not found: ${req.method} ${req.originalUrl}`, 404));

app.use('/api', apiRouter);

// Serve local /uploads files if present on disk
const uploadsDir = path.resolve(__dirname, '../uploads');
if (fs.existsSync(uploadsDir)) {
  app.use('/uploads', express.static(uploadsDir));
}

// Serve built React SPA (frontend/dist) in full-stack Node deployments (Render / VPS)
const distDir = path.resolve(__dirname, '../frontend/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return next();
    }
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

if (require.main === module) {
  const PORT = Number(process.env.PORT || 8000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MOWS Kids Clothing server listening on port ${PORT}`);
  });
}

module.exports = app;
