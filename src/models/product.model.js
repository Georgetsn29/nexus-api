import mongoose, { Schema } from "mongoose";

const productSchema = new Schema(
    {
        id: Number,
        name: String,
        price: Number,
        category: String,
        image: String,
        gallery: [String],
        description: String,
        features: [String],
        creat_at: {
            type: Number,
            default: () => Math.floor(Date.now() / 1000)
        }
    }
)

export const Product = mongoose.model('Product', productSchema)