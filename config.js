// Configuration. No secrets belong in this file: it ships to the phone.
export const FITBIT = {
  // Optional. Paste the OAuth 2.0 Client ID of a free Fitbit developer app here
  // (see README "Connecting a Fitbit"). Leave '' and the app works with manual steps only.
  clientId: '',
  // Must exactly match the Redirect URL registered with Fitbit. Leave null to use this page's address.
  redirectUri: null,
  scopes: ['activity'],
};
