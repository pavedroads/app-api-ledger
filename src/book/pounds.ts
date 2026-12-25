const words = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })

/** 123456 pence as "£1,234.56". */
export const pounds = (pence: number): string => words.format(pence / 100)
