const port = 4000;
const express = require("express");
const app = express();
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const cors = require("cors");

app.use(express.json());
app.use(cors());

const { Pool } = require("pg");

const pool = new Pool({
  user: "postgres",      // kendi kullanıcı adın
  host: "localhost",     // veya veritabanı server adresi
  database: "pern_clothes", // oluşturduğun db adı
  password: "1234",  // postgres şifren
  port: 5432,
});

pool.connect()
  .then(() => console.log("PostgreSQL connected"))
  .catch(err => console.error("Connection error", err.stack));

// API creation
app.get("/", (req, res) => {
  res.send("Express App is Running");
});

// Image storage engine
const storage = multer.diskStorage({
  destination: './upload/images',
  filename: (req, file, cb) => {
    return cb(null, `${file.fieldname}_${Date.now()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({ storage });

// Image endpoint
app.use('/images', express.static('upload/images'));

app.post("/upload", upload.single('product'), (req, res) => {
  res.json({
    success: 1,
    image_url: `http://localhost:${port}/images/${req.file.filename}`
  });
});

// Add product
app.post('/addproduct', async (req, res) => {
  const { name, image, category, new_price, old_price } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO products (name, image, category, new_price, old_price)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [name, image, category, new_price, old_price]
    );
    res.json({ success: true, product: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Database error" });
  }
});

// Remove product
app.post('/removeproduct', async (req, res) => {
  const { id } = req.body;
  try {
    await pool.query("DELETE FROM products WHERE id=$1", [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Database error" });
  }
});

// Get all products
app.get('/allproducts', async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM products ORDER BY id ASC");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Database error" });
  }
});

// Signup
app.post('/signup', async (req, res) => {
  const { username, email, password } = req.body;
  try {
    const check = await pool.query("SELECT * FROM users WHERE email=$1", [email]);
    if (check.rows.length > 0)
      return res.status(400).json({ success: false, errors: "Existing user" });

    let cart = {};
    for (let i = 0; i < 300; i++) cart[i] = 0;

    const result = await pool.query(
      "INSERT INTO users (name, email, password, cart) VALUES ($1,$2,$3,$4) RETURNING id",
      [username, email, password, cart]
    );

    const data = { user: { id: result.rows[0].id } };
    const token = jwt.sign(data, 'secret_ecom');
    res.json({ success: true, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Database error" });
  }
});

// Login
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query("SELECT * FROM users WHERE email=$1", [email]);
    if (result.rows.length === 0) {
      return res.status(400).json({ success: false, errors: "Wrong email id" });
    }
    const user = result.rows[0];
    if (user.password !== password) {
      return res.status(400).json({ success: false, errors: "Wrong password" });
    }
    const token = jwt.sign({ user: { id: user.id } }, 'secret_ecom');
    res.json({ success: true, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Database error" });
  }
});

// New collections
app.get('/newcollections', async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM products ORDER BY date DESC LIMIT 8"
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Database error" });
  }
});

// Popular in women
app.get('/popularinwomen', async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM products WHERE category=$1 LIMIT 4",
      ["women"]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: "Database error" });
  }
});

// Middleware to fetch user
const fetchUser = async (req, res, next) => {
  const token = req.header('auth-token');
  if (!token) {
    return res.status(401).send({ errors: "Please authenticate using valid token" });
  }
  try {
    const data = jwt.verify(token, 'secret_ecom');
    req.user = data.user;
    next();
  } catch (error) {
    res.status(401).send({ errors: "Please authenticate using a valid token" });
  }
};

// Cart endpoints
app.post('/addtocart', fetchUser, async (req, res) => {
  const { itemId } = req.body;
  try {
    const user = await pool.query("SELECT cart FROM users WHERE id=$1", [req.user.id]);
    let cart = user.rows[0].cart || {};
    cart[itemId] = (cart[itemId] || 0) + 1;
    await pool.query("UPDATE users SET cart=$1 WHERE id=$2", [cart, req.user.id]);
    res.send("Added");
  } catch (err) {
    console.error(err);
    res.status(500).send("Database error");
  }
});

app.post('/removefromcart', fetchUser, async (req, res) => {
  const { itemId } = req.body;
  try {
    const user = await pool.query("SELECT cart FROM users WHERE id=$1", [req.user.id]);
    let cart = user.rows[0].cart || {};
    if (cart[itemId] > 0) cart[itemId] -= 1;
    await pool.query("UPDATE users SET cart=$1 WHERE id=$2", [cart, req.user.id]);
    res.send("Removed");
  } catch (err) {
    console.error(err);
    res.status(500).send("Database error");
  }
});

app.post('/getcart', fetchUser, async (req, res) => {
  try {
    const user = await pool.query("SELECT cart FROM users WHERE id=$1", [req.user.id]);
    res.json(user.rows[0].cart || {});
  } catch (err) {
    console.error(err);
    res.status(500).send("Database error");
  }
});

app.listen(port, (error) => {
  if (!error) {
    console.log("Server Running on Port " + port);
  } else {
    console.log("Error : " + error);
  }
});
