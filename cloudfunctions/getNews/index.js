const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async () => {
  try {
    const res = await db.collection("news").doc("latest").get();
    return { ok: true, feed: res.data };
  } catch (error) {
    return { ok: false, code: "EMPTY", error: error.message || String(error) };
  }
};
