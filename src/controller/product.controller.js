import { Product } from "../models/product.model.js";

const convertToBase64 = (file) => {
    return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
};


export const getProduct = async (req, res) => {
    try {
        const products = await Product.find().sort({ createdAt: -1 });
        res.status(200).json(products);
    } catch (error) {
        res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

// CREATE Item
export const createProduct = async (req, res) => {
    try {
        const data = { ...req.body };

        // 1. Handle Single Main Image
        if (req.files && req.files.image) {
            data.image = convertToBase64(req.files.image[0]);
        }

        // 2. Handle Gallery Array (Up to 3)
        if (req.files && req.files.gallery) {
            data.gallery = req.files.gallery.map(file => convertToBase64(file));
        }

        // 3. Handle Features (convert string to array)
        if (req.body.features) {
            data.features = req.body.features.split(',').map(f => f.trim());
        }

        await Product.create(data);

        if (req.get('Content-Type')?.includes('multipart/form-data')) {
            return res.redirect("/admin?model=product");
        }
        res.status(201).json({ message: "Success" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
};

// UPDATE Item (The fix for Postman sync)
export const updateProduct = async (req, res) => {
    try {
        const updateData = { ...req.body };

        // 1. Handle Main Image (using req.files because of upload.fields)
        if (req.files && req.files.image) {
            updateData.image = convertToBase64(req.files.image[0]);
        }

        // 2. Handle Gallery (Up to 3)
        if (req.files && req.files.gallery) {
            updateData.gallery = req.files.gallery.map(file => convertToBase64(file));
        }

        // 3. Handle Features conversion
        if (req.body.features) {
            updateData.features = req.body.features.split(',').map(f => f.trim());
        }

        const updated = await Product.findByIdAndUpdate(
            req.params.id, 
            updateData, 
            { new: true }
        );
        
        // Safety check for browser vs API
        const contentType = req.get('Content-Type') || '';
        if (contentType.includes('multipart/form-data') || req.headers.referer) {
            return res.redirect("/admin?model=product");
        }

        res.status(200).json(updated);
    } catch (error) {
        console.error("Update Error:", error);
        res.status(500).json({ error: error.message });
    }
};

export const deleteProduct = async (req, res) => {
    try {
        const deleted = await Product.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ message: "Not found" });

        // Check if the request is coming from your Admin Panel (EJS)
        // Browsers sending forms usually have 'application/x-www-form-urlencoded'
        if (req.get('Content-Type')?.includes('application/x-www-form-urlencoded') || req.headers.referer) {
            return res.redirect("/admin?model=product");
        }

        // Keep this for Postman/API usage
        res.status(200).json({ message: "Deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};