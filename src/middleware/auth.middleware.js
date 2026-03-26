import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";

export const protect = async (req, res, next) => {
    try {
        // Log to terminal to see what's happening behind the scenes
        console.log("--- Auth Shield ---");
        console.log("Cookies found:", req.cookies); //

        const token = req.cookies.token;

        if (!token) {
            console.log("Access Denied: No token in cookies.");
            return res.status(401).json({ error: "Not authorized, please login" });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // Attach user to request
        req.user = await User.findById(decoded.id).select("-password");
        
        console.log(`Access Granted: ${req.user.name}`);
        next();
    } catch (error) {
        console.error("JWT Error:", error.message);
        res.status(401).json({ error: "Token failed" });
    }
};