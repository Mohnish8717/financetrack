/**
 * Integration tests — end-to-end API flows using supertest.
 */

const request = require('supertest');
const app = require('../../src/app');
const { getDatabase, closeDatabase } = require('../../src/config/database');

process.env.DB_PATH = ':memory:';

let authToken;
let userId;

beforeAll(() => {
  getDatabase(); // init schema
});

afterAll(() => {
  closeDatabase();
});

describe('Auth Flow', () => {
  it('POST /api/auth/signup — should register a new user', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({
        email: 'integration@test.com',
        password: 'password123',
        firstName: 'Integration',
        lastName: 'Tester',
        familyName: 'Test Family',
        familyType: 'FAMILY',
      });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('integration@test.com');
    expect(res.body.user.role).toBe('OWNER');
    expect(res.body.user.passwordHash).toBeUndefined(); // should be sanitized
    authToken = res.body.token;
    userId = res.body.user.id;
  });

  it('POST /api/auth/signup — should reject duplicate email', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({
        email: 'integration@test.com',
        password: 'password123',
        firstName: 'Dup',
        lastName: 'User',
      });

    expect(res.status).toBe(409);
  });

  it('POST /api/auth/login — should authenticate', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'integration@test.com', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it('POST /api/auth/login — should reject wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'integration@test.com', password: 'wrongpass' });

    expect(res.status).toBe(401);
  });
});

describe('Transaction CRUD', () => {
  let transactionId;

  it('POST /api/transactions — should create a transaction', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        amount: 42.50,
        type: 'EXPENSE',
        category: 'GROCERIES',
        date: '2026-04-15',
        description: 'Weekly groceries',
        tags: ['food', 'weekly'],
      });

    expect(res.status).toBe(201);
    expect(res.body.amount).toBe(42.5);
    expect(res.body.category).toBe('GROCERIES');
    expect(res.body.tags).toEqual(['food', 'weekly']);
    transactionId = res.body.id;
  });

  it('GET /api/transactions — should list transactions with pagination', async () => {
    const res = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${authToken}`)
      .query({ page: 1, limit: 10 });

    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
    expect(res.body.total).toBeGreaterThanOrEqual(1);
    expect(res.body.page).toBe(1);
  });

  it('GET /api/transactions — should filter by category', async () => {
    const res = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${authToken}`)
      .query({ category: 'GROCERIES' });

    expect(res.status).toBe(200);
    expect(res.body.data.every(t => t.category === 'GROCERIES')).toBe(true);
  });

  it('GET /api/transactions/:id — should get a single transaction', async () => {
    const res = await request(app)
      .get(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(transactionId);
  });

  it('PUT /api/transactions/:id — should update a transaction', async () => {
    const res = await request(app)
      .put(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ amount: 55.00, description: 'Updated groceries' });

    expect(res.status).toBe(200);
    expect(res.body.amount).toBe(55);
    expect(res.body.description).toBe('Updated groceries');
  });

  it('DELETE /api/transactions/:id — should soft-delete', async () => {
    const res = await request(app)
      .delete(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);

    // Verify it's gone from normal queries
    const get = await request(app)
      .get(`/api/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(get.status).toBe(404);
  });

  it('should reject unauthenticated requests', async () => {
    const res = await request(app).get('/api/transactions');
    expect(res.status).toBe(401);
  });
});

describe('Budget Flow', () => {
  let budgetId;

  it('POST /api/budgets — should create a budget', async () => {
    const res = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        category: 'GROCERIES',
        amountLimit: 600,
        alertThresholdPercentage: 80,
        period: 'MONTHLY',
        startDate: '2026-04-01',
        endDate: '2026-04-30',
      });

    expect(res.status).toBe(201);
    expect(res.body.amountLimit).toBe(600);
    budgetId = res.body.id;
  });

  it('GET /api/budgets — should list with spending data', async () => {
    // Add some spending
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ amount: 200, type: 'EXPENSE', category: 'GROCERIES', date: '2026-04-10' });

    const res = await request(app)
      .get('/api/budgets')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    const grocery = res.body.find(b => b.category === 'GROCERIES');
    expect(grocery.currentSpending).toBeGreaterThanOrEqual(200);
    expect(grocery.status).toBe('ON_TRACK');
  });

  it('DELETE /api/budgets/:id — should deactivate', async () => {
    const res = await request(app)
      .delete(`/api/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.isActive).toBe(false);
  });
});

describe('Alerts', () => {
  it('GET /api/alerts — should list user alerts', async () => {
    const res = await request(app)
      .get('/api/alerts')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  it('GET /api/alerts/preferences — should return preferences', async () => {
    const res = await request(app)
      .get('/api/alerts/preferences')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.frequency).toBe('REAL_TIME');
    expect(res.body.channels).toContain('IN_APP');
  });

  it('PUT /api/alerts/preferences — should update preferences', async () => {
    const res = await request(app)
      .put('/api/alerts/preferences')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ frequency: 'DAILY_DIGEST', lowBalance: false });

    expect(res.status).toBe(200);
    expect(res.body.frequency).toBe('DAILY_DIGEST');
    expect(res.body.lowBalance).toBe(false);
  });
});

describe('Dashboard', () => {
  it('GET /api/dashboard/overview — should return dashboard data', async () => {
    const res = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${authToken}`)
      .query({ period: '2026-04' });

    expect(res.status).toBe(200);
    expect(res.body.period).toBe('April 2026');
    expect(res.body.summary).toBeDefined();
    expect(res.body.summary.totalIncome).toBeDefined();
    expect(res.body.summary.totalExpenses).toBeDefined();
  });

  it('GET /api/dashboard/categories — should return category breakdown', async () => {
    const res = await request(app)
      .get('/api/dashboard/categories')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('GET /api/dashboard/trends — should return monthly trends', async () => {
    const res = await request(app)
      .get('/api/dashboard/trends')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.months).toBeDefined();
    expect(res.body.income).toBeDefined();
    expect(res.body.expenses).toBeDefined();
  });

  it('GET /api/dashboard/net-worth — should return net worth', async () => {
    const res = await request(app)
      .get('/api/dashboard/net-worth')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.current).toBeDefined();
    expect(res.body.trend).toBeDefined();
  });
});

describe('Validation Errors', () => {
  it('should return 400 with field-level errors for invalid input', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ amount: -100, type: 'INVALID', date: 'bad-date' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(res.body.details).toBeDefined();
    expect(res.body.details.length).toBeGreaterThanOrEqual(1);
  });

  it('should return 404 for non-existent endpoints', async () => {
    const res = await request(app).get('/api/nonexistent');
    expect(res.status).toBe(404);
  });
});

describe('Health Check', () => {
  it('GET /api/health — should return ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
