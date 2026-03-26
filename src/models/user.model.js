import mongoose from "mongoose";

const paymentMethodSchema = new mongoose.Schema({
  last4: { type: String, required: true },
  expiry: { type: String, required: true },
  isDefault: { type: Boolean, default: false },
  brand: { type: String, default: 'visa' } // Optional: to show card icons
});

const userSchema = new mongoose.Schema({
    name: { 
        type: String, 
        required: [true, "Please provide a name"],
        trim: true 
    },
    email: { 
        type: String, 
        required: [true, "Please provide an email"], 
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please add a valid email']
    },
    password: { 
        type: String, 
        required: [true, "Please provide a password"],
        minlength: 6,
        select: false 
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    // ADD THIS FIELD
    orders: {
        type: Array,
        default: []
    },
    paymentMethods: [paymentMethodSchema],
    verificationToken: String,
    isVerified: {
        type: Boolean,
        default: false
    },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
}, { 
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

export const User = mongoose.model("User", userSchema);