const jwt = require('jsonwebtoken');
const { unauthorized } = require('../utils/errors');


const verifyJWT = (req, res, next) => {

  const token = req.headers.authorization?.split(' ')[1];


    if (!token) return unauthorized(res,"missing authorization");
    jwt.verify(
        token,
        process.env.ACCESS_TOKEN_SECRET,
        (err, decoded) => {
          if (err) return unauthorized(res, err.message);
          // Access userID from the decoded token
        //   console.log("decoded.userID",decoded.userID)
          req.userID = decoded.userID;
          next();
        }
      );
      
}

module.exports = verifyJWT