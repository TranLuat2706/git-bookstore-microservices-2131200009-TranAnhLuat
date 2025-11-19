import express from 'express';
import morgan from 'morgan';
import { createProxyMiddleware } from 'http-proxy-middleware';

const app = express();
app.use(morgan('dev'));

const apiRoutes = {
  '/api': 'http://api-gateway:8000',
  '/':    'http://host.docker.internal:3000' 
};

for (const [route, target] of Object.entries(apiRoutes)) {
  app.use(route, createProxyMiddleware({
    target,
    changeOrigin: true,
    ws: true,
  }));
}

app.listen(8000, () => {
  console.log('API Gateway running on http://localhost:8000');
  console.log('→ /api/users/*    → user-service');
  console.log('→ /api/products/* → product-service');
  console.log('→ /api/orders/*   → order-service');
  console.log('→ /               → frontend (via host.docker.internal:3000)');
});