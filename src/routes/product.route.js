import { Router } from "express";
import multer from "multer";
import { createProduct, deleteProduct, getProduct, updateProduct } from "../controller/product.controller.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// Unified Routes
router.route('/')
    .get(getProduct)
    .post(upload.fields([
        { name: 'image', maxCount: 1 }, 
        { name: 'gallery', maxCount: 3 }
    ]), createProduct);



router.route('/:id')
    .patch(upload.single('image'), updateProduct)
    .delete(deleteProduct);

// EJS Form-specific Routes (Pointed to the SAME controller functions)
router.post("/crud/add", upload.fields([
    { name: 'image', maxCount: 1 },   // Main profile image
    { name: 'gallery', maxCount: 3 }  // The 3 gallery images
]), createProduct);
// Do the same for the update route
router.post("/crud/update/:id", upload.fields([
    { name: 'image', maxCount: 1 }, 
    { name: 'gallery', maxCount: 3 }
]), updateProduct);

// Delete doesn't need multer
router.post("/crud/delete/:id", deleteProduct);

export default router;