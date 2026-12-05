# Loan EMI Calculator

A small loan EMI calculator built as a reusable web component, `<emi-calculator>`, using only HTML, CSS and JavaScript (no libraries, no build step).

## Features
- Inputs: loan amount, yearly interest rate, tenure (years or months)
- Input validation with clear inline error messages
- Outputs: monthly EMI, total interest, total payment
- Creative touch: a chart of how each EMI splits between principal and interest, with a slider to move through the loan month by month

## Formula
`EMI = P × r × (1 + r)^n / ((1 + r)^n − 1)`
- `P` = loan amount, `r` = monthly rate (yearly rate ÷ 12 ÷ 100), `n` = number of months
- If the rate is 0%, `EMI = P / n`

## Validation rules
| Field | Allowed |
|---|---|
| Amount | ₹10,000 to ₹10,00,00,000 |
| Rate | 0% to 40% per year |
| Tenure | Whole number, 1 month to 30 years |

## Run it
Open `index.html` in a browser. Nothing to install.

## Use the component elsewhere
```html
<script src="emi-calculator.js" defer></script>
<emi-calculator></emi-calculator>
```

## Files
- `index.html` – demo page
- `style.css` – page styles
- `emi-calculator.js` – the web component (its own styles live inside it, in Shadow DOM)

## Live demo
Add your GitHub Pages link here after you publish.
