export const normalizePhoneNumber = (value: string) =>
  value.replace(/\D/g, '');

export const formatPhoneNumber = (value: string) => {
  const digits = normalizePhoneNumber(value);
  if (digits.length === 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith('1')) {
    return `${digits.slice(0, 1)}-${digits.slice(1, 4)}-${digits.slice(
      4,
      7,
    )}-${digits.slice(7)}`;
  }
  return digits;
};
