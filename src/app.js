import express from "express";
import CORS from "cors";
import path from "path";
import { fileURLToPath } from "url";
import productRouter from "./routes/product.route.js";
import authRouter from "./routes/auth.route.js"; // 1. Import Auth Router
import { Product } from "./models/product.model.js";
import cookieParser from "cookie-parser";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

app.use(cookieParser()); // 2. Use before your routes
app.use(express.json());

// View Engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Middleware (Cleaned up duplicates)
app.use(CORS({ 
  origin: "http://localhost:3000", 
  credentials: true, // Allow cookies to be sent and received
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"]
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Routes
app.use("/api/v1/product", productRouter);
app.use("/api/v1/users", authRouter); // 2. Add Auth Route (accessible at /api/v1/users/auth)

// Admin Panel (existing logic)
app.get('/admin', async (req, res) => {
    const currentModel = req.query.model || 'product';
    let items = [];
    let pageTitle = 'Management';

    try {
        if (currentModel === 'product') {
            items = await Product.find().sort({ createdAt: -1 });
            pageTitle = 'Product Management';
        } 
        res.render('adminCrud', { items, currentModel, pageTitle });
    } catch (err) {
        console.error(err);
        res.status(500).send("Error loading admin panel");
    }
});

export default app;