const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const axios = require("axios");

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: process.env.AWS_ACCESS_KEY_ID
    ? {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
      }
    : undefined
});

exports.uploadFromUrl = async ({ url, key, contentType = "application/pdf", bucket = process.env.S3_BUCKET_NAME }) => {
  // For testing without real AWS credentials
  if (!bucket || bucket === "your-bucket-name" || 
      !process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID === "your_aws_access_key") {
    console.log("Using mock S3 response for testing");
    return `https://mock-s3-bucket.s3.amazonaws.com/${key}`;
  }

  if (!process.env.AWS_REGION) {
    throw new Error("AWS_REGION env var is required");
  }
  
  const response = await axios.get(url, { responseType: "arraybuffer" });
  await s3Client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: response.data,
      ContentType: contentType
    })
  );

  return `https://${bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
};
