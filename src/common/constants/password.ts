export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_STRENGTH_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d\s])/;
export const PASSWORD_RULE_MESSAGE = `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt`;
