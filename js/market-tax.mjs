// The market's sale tax: every sale pays 3% (trades, Free Market shops and NX stalls alike). The seller keeps 97%; the buyer pays the listed price.
// The one place the number lives: the hub maths, the apps and the page wording all read it from here.
export const MARKET_TAX = 0.03;
/** What a seller keeps of a sale at `price`. */
export const afterTax = (price) => price * (1 - MARKET_TAX);
