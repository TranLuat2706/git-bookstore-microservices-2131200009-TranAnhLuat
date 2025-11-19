import express from 'express';
import axios from 'axios';
import db from './db.js';
import { connectToBroker, publishMessage } from './broker.js';

const app = express();
app.use(express.json());

// RabbitMQ
connectToBroker().catch(err => console.error('Broker init error', err));

// Create order
app.post('/', async (req, res) => {
  // TODO: Implement order creation with the following steps:
  // 1. Validate request body:
  //    - Check productId exists
  //    - Check quantity is positive
  // 2. Call product service to verify product exists:
  //    - Use axios to GET product details
  //    - Handle timeouts and errors
  // 3. Insert order into database:
  //    - Add to orders table with PENDING status
  // 4. Publish order.created event to message broker:
  //    - Include order id, product details, quantity
  // 5. Return success response with order details
  try {
    const { productId, quantity } = req.body;

    if (!productId || !quantity || quantity <= 0) {
      return res.status(400).json({ error: 'productId and positive quantity are required' });
    }

    const productResponse = await axios.get(
      `http://product-service:8002/products/${productId}`
    );
    const product = productResponse.data;

    if (!product || !product.id) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const orderResult = await db.query(
      `INSERT INTO orders (product_id, product_title, product_price, quantity, total_price, status)
       VALUES ($1, $2, $3, $4, $5, 'PENDING')
       RETURNING *`,
      [
        product.id,
        product.title,
        product.price,
        quantity,
        product.price * quantity
      ]
    );

    const order = orderResult.rows[0];

    const eventMessage = {
      event: 'ORDER_CREATED',
      orderId: order.id,
      productId: product.id,
      productTitle: product.title,
      quantity,
      totalPrice: order.total_price,
      createdAt: order.created_at || new Date().toISOString()
    };

    await publishMessage('order_events', eventMessage);
    console.log('Published ORDER_CREATED event:', eventMessage);

    res.status(201).json({
      message: 'Order created successfully',
      order
    });

  } catch (err) {
    console.error('Create order error:', err.message || err);

    if (err.response?.status === 404) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.status(500).json({ error: 'Failed to create order' });
  }
});

// List orders
app.get('/', async (_req, res) => {
  const r = await db.query('SELECT * FROM orders ORDER BY id DESC');
  res.json(r.rows);
});

// Get order by id
app.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const r = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
  if (r.rows.length === 0) return res.status(404).json({ error: 'Order not found' });
  res.json(r.rows[0]);
});

const PORT = 8003;
app.listen(PORT, () => console.log(`Order Service running on ${PORT}`));
