import { User } from "../models/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dns from 'dns';
import { promisify } from 'util';
import crypto from "crypto";
import sendEmail from "../utils/sendEmail.js";

const resolveMx = promisify(dns.resolveMx);

const isDomainValid = async (email) => {
    const domain = email.split('@')[1];
    try {
        const addresses = await resolveMx(domain);
        return addresses && addresses.length > 0;
    } catch (e) {
        return false;
    }
};

const sendTokenResponse = (user, statusCode, res) => {
    const token = jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET || 'fallback_secret',
        { expiresIn: '1d' }
    );

    // 1. Define the options object FIRST
    const options = {
    httpOnly: true,
    secure: false, // Must be false for HTTP localhost
    sameSite: 'lax', 
    maxAge: 24 * 60 * 60 * 1000, 
    path: '/', // Ensure it's available for the whole site
    domain: 'localhost' // Add this explicitly to test
}; 

    // 2. Send the response with ONE clear cookie instruction
    return res.status(statusCode).cookie('token', token, options).json({
        success: true,
        user: { 
            id: user._id, 
            name: user.name, 
            email: user.email,
            isVerified: user.isVerified ,
            orders: user.orders || []
        }
    });
};

export const authUser = async (req, res) => {
    try {
        const { email, password, name, isLogin } = req.body;

        if (isLogin) {
            const user = await User.findOne({ email }).select("+password"); 
    
    if (!user) return res.status(404).json({ error: "User not found" });

    // Now user.password will exist and bcrypt can compare it
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: "Invalid credentials" });

    // Optional: Check if verified before allowing login
    if (!user.isVerified) {
        return res.status(403).json({ error: "Please verify your email first." });
    }

    sendTokenResponse(user, 200, res);
        } else {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                return res.status(400).json({ error: "Invalid email format" });
            }

            const domainExists = await isDomainValid(email);
            if (!domainExists) {
                return res.status(400).json({ error: "Email domain does not exist or cannot receive mail" });
            }

            const existingUser = await User.findOne({ email });
            if (existingUser) return res.status(400).json({ error: "User already exists" });

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            const verificationToken = crypto.randomBytes(32).toString("hex");

            const user = await User.create({ 
                name, 
                email, 
                password: hashedPassword,
                verificationToken,
                isVerified: false 
            });

            const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify/${verificationToken}`;
            const message = `
                <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                    <h2 style="color: #6d28d9;">Verify your Nexus account</h2>
                    <p>Hi ${name},</p>
                    <p>Please click the button below to verify your email address and activate your account.</p>
                    <a href="${verificationUrl}" style="background: #6d28d9; color: white; padding: 12px 25px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">Verify Email Address</a>
                    <p style="margin-top: 20px; font-size: 0.8em; color: #666;">If the button doesn't work, copy and paste this link into your browser:<br/> ${verificationUrl}</p>
                </div>
            `;

            try {
                await sendEmail({
                    email: user.email,
                    subject: 'Verify your Account',
                    message
                });

                res.status(201).json({ 
                    success: true, 
                    message: "Verification email sent! Please check your inbox." 
                });
            } catch (mailError) {
                await User.findByIdAndDelete(user._id);
                console.error("Mail Send Error:", mailError);
                return res.status(500).json({ error: "Failed to send verification email. Please try again." });
            }
        }
    } catch (error) {
        console.error("Auth Error:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

export const verifyEmail = async (req, res) => {
    try {
        const user = await User.findOne({ verificationToken: req.params.token });

        if (!user) {
            return res.status(400).json({ error: "Invalid or expired verification token" });
        }

        user.isVerified = true;
        user.verificationToken = undefined;
        await user.save();

        res.status(200).json({ success: true, message: "Email verified successfully!" });
    } catch (error) {
        res.status(500).json({ error: "Server error during verification" });
    }
};

export const getMe = async (req, res) => {
    // req.user is already populated by your 'protect' middleware
    // and password is naturally excluded because of 'select: false'
    res.status(200).json({
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        isVerified: req.user.isVerified,
        orders: req.user.orders || [],
        paymentMethods: req.user.paymentMethods || []
    });
};

export const logout = (req, res) => {
    res.cookie("token", "", { httpOnly: true, expires: new Date(0) });
    res.status(200).json({ message: "Logged out successfully" });
};

export const updateUserProfile = async (req, res) => {
    try {
        const { name, email } = req.body;
        // req.user is populated by your 'protect' middleware
        const user = await User.findById(req.user._id);

        if (!user) return res.status(404).json({ error: "User not found" });

        if (name) user.name = name;
        if (email) user.email = email;

        await user.save();

        res.status(200).json({
            success: true,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                isVerified: user.isVerified
            }
        });
    } catch (error) {
        console.error("Update Error:", error);
        res.status(500).json({ error: "Failed to update profile" });
    }
};

export const deleteAccount = async (req, res) => {
  try {
    // 1. Find user (req.user.id comes from your protect middleware)
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    // 2. Wipe from DB
    await User.findByIdAndDelete(req.user.id);

    // 3. Clear the auth cookie
    res.cookie("token", "", { 
      httpOnly: true, 
      expires: new Date(0),
      path: '/' 
    });

    res.status(200).json({ success: true, message: "Account deleted" });
  } catch (error) {
    res.status(500).json({ error: "Server error during deletion" });
  }
};


export const addOrder = async (req, res) => {
    try {
        // req.user.id is populated by your protect/auth middleware
        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        // Add the order to the beginning of the array
        user.orders.unshift(req.body.order);

        await user.save();

        res.status(200).json({
            success: true,
            orders: user.orders
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const addPaymentMethod = async (req, res) => {
  try {
    const { last4, expiry } = req.body;
    const userId = req.user.id; 

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const newCard = {
      last4,
      expiry,
      isDefault: user.paymentMethods.length === 0 
    };

    user.paymentMethods.push(newCard);
    await user.save();

    // Get the last added card to return the DB-generated _id
    const savedCard = user.paymentMethods[user.paymentMethods.length - 1];
    
    res.status(200).json({ 
      success: true, 
      paymentMethod: {
        id: savedCard._id, // Mapping _id to id for your frontend
        last4: savedCard.last4,
        expiry: savedCard.expiry,
        isDefault: savedCard.isDefault
      } 
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error saving payment method' });
  }
};

// Ensure your delete function matches your route parameter (:id)
export const deletePaymentMethod = async (req, res) => {
  try {
    const userId = req.user.id;
    const cardId = req.params.id; // This must match the name in your routes file

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    // Mongoose .pull is the cleanest way to remove from an array of sub-documents
    user.paymentMethods.pull({ _id: cardId });
    await user.save();

    res.status(200).json({ 
      success: true, 
      message: 'Card removed successfully' 
    });
  } catch (error) {
    console.error("Delete Payment Error:", error);
    res.status(500).json({ success: false, error: 'Server error deleting payment method' });
  }
};