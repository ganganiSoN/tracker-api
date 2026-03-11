const jwt = require("jsonwebtoken");

const protect = (req, res, next) => {
  let token;

  // 1. Check if the header exists and starts with "Bearer "

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      // 2. Split the string to grab just the token itself
      token = req.headers.authorization.split(" ")[1];

      // 3. Verify the token using your secret key from the .env file
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // 4. Attach the decoded user ID to the request object
      req.user = decoded.userId;

      // 5. Allow the request to proceed to the actual route
      next();
    } catch (error) {
      console.error("Token verification failed");
      res.status(401).json({ message: "Not authorized, invalid token" });
    }
  }

  if (!token) {
    res.status(401).json({ message: "Not authorized, no token provided" });
  }
};

module.exports = protect;
