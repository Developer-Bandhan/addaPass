/**
 * Who runs AddaPass, for the Terms, Privacy, Refund and Contact pages (Razorpay checks them).
 * TODO before sending the website to Razorpay: replace every value in [brackets].
 */
export const BUSINESS = {
  /** The name people know */
  brand: "AddaPass",
  /** The person or company that runs it, as on the PAN and the bank account */
  owner: "Bandhan Sarkar",
  email: "addapassweb@gmail.com",
  /** 10 digits, without +91 */
  phone: "7872237003",
  city: "Midnapore",
  state: "West Bengal",
  /**
   * The site's address, without a / at the end. Google's tags, sitemap.xml and the Terms use it.
   * To move to another domain, follow "Domain bodlate hole" in docs/DEPLOY.md.
   */
  website: "https://addapass.renolds.in",
  /** For "Last updated" on the policy pages */
  updated: "19 December 2026",
};
