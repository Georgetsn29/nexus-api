import express from "express";
import { authUser, verifyEmail, getMe, logout, updateUserProfile, deleteAccount, addOrder, addPaymentMethod, deletePaymentMethod } from "../controller/auth.controller.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

// The controller handles the logic, so we keep these lines simple
router.post("/auth", authUser);
router.get("/me", protect, getMe);
router.post("/logout", logout);
router.get("/verify/:token", verifyEmail);
router.put("/update", protect, updateUserProfile);
router.delete('/delete', protect, deleteAccount);
router.post('/orders', protect, addOrder);
router.post('/payments', protect, addPaymentMethod);
router.delete('/payments/:id', protect, deletePaymentMethod);

export default router;