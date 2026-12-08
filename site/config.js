// Public settings of the Appwrite project. No secrets belong in this file.
export const CONFIG = {
  endpoint: "https://fra.cloud.appwrite.io/v1",
  projectId: "6b0f3b3d000431c93b90",
  databaseId: "rplnl",
  tableId: "shipments",
  functionId: "read-printscreen",
  // Adds people to the team when they give the team code (the code itself is only on the server).
  accessFunctionId: "grant-access",
  // Only these email domains can get access (also set on the grant-access function).
  allowedDomains: ["rhenus.com"],
  teamId: "rplnl-team",
  // Clicking a file number copies it and opens this address. Leave empty to switch that off.
  rocsUrl: "https://nl.rocs.rhenus.cloud/",
  // Test phase only: true = no sign-in screen (guest session). Set to false before real use.
  testMode: true
};
