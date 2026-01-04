const hubExistQuery = "SELECT * FROM hubs WHERE hubMacId = ?";
const insertHubQuery =
  "INSERT INTO hubs(hubMacId,hubcode,userId) VALUES(?,?,?)";
const gethubsQuery = "SELECT * FROM hubs WHERE userId = ? AND active=1";

const deviceExistQuery = "SELECT * FROM devices where code = ? AND active = 1";

const insertDeviceQuery =
  "INSERT INTO devices(invoiceNumber,purchaseDate,code,macId,hubID,userId) VALUES(?,?,?,?,?,?)";

const getregisterDevicesQuery = "SELECT * FROM devices WHERE userId = ? AND active=1";

const deletehubQuery = "UPDATE hubs SET active = 0 WHERE userId = ? AND id = ?"
const deletedeviceQuery = "UPDATE devices SET active = 0 WHERE userId = ? AND id = ?"
const gethubdevicesQuery = "SELECT * FROM devices WHERE userId = ? AND hubID = ?"
module.exports = {
  deviceExistQuery,
  insertDeviceQuery,
  getregisterDevicesQuery,
  hubExistQuery,
  insertHubQuery,
  gethubsQuery,
  deletehubQuery,
  deletedeviceQuery,
  gethubdevicesQuery
};
