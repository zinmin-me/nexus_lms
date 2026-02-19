/**
 * One-time script to configure CORS on the R2 bucket.
 * Run with: npx ts-node scripts/configure-r2-cors.ts
 */
import 'dotenv/config';
import { S3Client, PutBucketCorsCommand } from '@aws-sdk/client-s3';

const accountId = process.env.R2_ACCOUNT_ID!;
const accessKeyId = process.env.R2_ACCESS_KEY_ID!;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY!;
const bucketName = process.env.R2_BUCKET_NAME!;

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId, secretAccessKey },
});

async function main() {
  console.log(`Configuring CORS for bucket: ${bucketName}`);

  await s3.send(
    new PutBucketCorsCommand({
      Bucket: bucketName,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: ['*'], // In production, restrict to your domain(s)
            AllowedMethods: ['GET', 'HEAD'],
            AllowedHeaders: ['*'],
            ExposeHeaders: ['Content-Length', 'Content-Range', 'Accept-Ranges', 'Content-Type'],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );

  console.log('✅ CORS configured successfully!');
  console.log('   AllowedOrigins: *');
  console.log('   AllowedMethods: GET, HEAD');
}

main().catch((err) => {
  console.error('Failed to configure CORS:', err);
  process.exit(1);
});
