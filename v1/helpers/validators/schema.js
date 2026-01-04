const Joi = require('joi');

//register validation
const registerschema = Joi.object({
  name: Joi.string().max(255),
  email: Joi.string().email().min(3).max(255).required(),
  role: Joi.string().max(255),
  password: Joi.string()
  .min(8)
  .max(255)
  .required()
  .pattern(
    new RegExp(
      "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]+$"
    )
  )
  .messages({
    'string.pattern.base': 'Password must include at least one uppercase letter, one lowercase letter, one digit, and one special character.'
  }),
  state: Joi.string().max(255),
  city: Joi.string().max(255),
  dob: Joi.string()
  .max(10)
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .messages({
    'string.pattern.base': 'Date of Birth must be in YYYY-MM-DD format.',
  }),
  phoneNumber: Joi.string().max(15),
gender: Joi.string().valid('Male', 'Female', 'Other'),
});

const updateUserPasswordSchema = Joi.object({
  password: Joi.string()
  .min(8)
  .max(255)
  .required()
  .pattern(
    new RegExp(
      "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]+$"
    )
  )
  .messages({
    'string.pattern.base': 'Password must include at least one uppercase letter, one lowercase letter, one digit, and one special character.'
  }),
}) 


module.exports = {
  registerschema,
  updateUserPasswordSchema
};
