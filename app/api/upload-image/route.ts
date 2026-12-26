import { NextRequest, NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData().catch(() => null);
    const file = formData?.get('image');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'No image file provided' },
        { status: 400 }
      );
    }

    // The browser sends a print-size JPEG; accept only formats Cloudinary and Lob both handle.
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      return NextResponse.json(
        { error: 'Image must be a JPG or PNG' },
        { status: 400 }
      );
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: 'File size must be less than 10MB' },
        { status: 400 }
      );
    }

    // Convert File to Buffer
    const buffer = Buffer.from(await file.arrayBuffer());
    
    // Generate unique filename
    const timestamp = Date.now();
    const filename = `postcard-${timestamp}-${Math.random().toString(36).substring(2, 15)}`;
    
    // Upload directly to Cloudinary
    const cloudinaryResult = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder: 'postcards',
          // Lob prints a 4x6 card at 6.25 x 4.25 in (with bleed) at 300 DPI, and
          // only accepts JPG, PNG or PDF, so keep full print size and store as JPG.
          transformation: [
            {
              width: 1875,
              height: 1275,
              crop: 'fill',
              gravity: 'auto',
              quality: 'auto:best',
              format: 'jpg'
            }
          ],
          public_id: filename,
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      ).end(buffer);
    });

    const cloudinaryUrl = (cloudinaryResult as any).secure_url;
    const cloudinaryPublicId = (cloudinaryResult as any).public_id;

    // Return the Cloudinary URL and public ID - will be stored in orders table later
    return NextResponse.json({
      success: true,
      cloudinaryUrl: cloudinaryUrl,
      publicId: cloudinaryPublicId,
      filename,
    });

  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}