import { Request, Response } from "express";
import { issueMockToken } from "../../infrastructure/storage/auth.store";
import { AuthUser } from "./auth.types";

export class AuthController {
  constructor() {}

   login = (req: Request, res: Response) => {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user: AuthUser = {
      id: "user-1",
      email,
      role: "user",
    };

    const token = issueMockToken(user);

    return res.json({
      status: true,
      token,
      user,
    });
  };
}
