import { NextResponse } from "next/server";

export async function GET() {
  try {
    // Test LOB API key validity by making a simple API call
    const apiKey = process.env.LOB_API_KEY;
    
    if (!apiKey) {
      return NextResponse.json({
        success: false,
        message: "LOB_API_KEY environment variable is not set",
        apiKeyStatus: "Missing"
      });
    }

    if (!apiKey.startsWith('test_') && !apiKey.startsWith('live_')) {
      return NextResponse.json({
        success: false,
        message: "LOB API key format appears invalid",
        apiKeyStatus: "Invalid Format",
        keyPreview: apiKey.substring(0, 15) + "..."
      });
    }

    // Test API connection
    const response = await fetch('https://api.lob.com/v1/postcards?limit=1', {
      headers: {
        'Authorization': `Basic ${Buffer.from(apiKey + ':').toString('base64')}`,
        'Content-Type': 'application/json'
      }
    });

    if (response.ok) {
      const data = await response.json();
      return NextResponse.json({
        success: true,
        message: "LOB API is working correctly! 🎉",
        apiKeyStatus: "Valid",
        keyType: apiKey.startsWith('test_') ? "Test Environment" : "Live Environment",
        testResult: "Successfully connected to LOB API",
        postcardCount: data.count || 0,
        webookEndpoint: `${process.env.NEXT_PUBLIC_BASE_URL}/api/lob-webhook`
      });
    } else {
      const errorText = await response.text();
      return NextResponse.json({
        success: false,
        message: "LOB API authentication failed",
        apiKeyStatus: response.status === 401 ? "Unauthorized - Invalid API Key" : "API Error",
        httpStatus: response.status,
        error: errorText,
        keyType: apiKey.startsWith('test_') ? "Test Key" : "Live Key"
      }, { status: response.status });
    }
    
  } catch (error: any) {
    console.error("LOB API test failed:", error);
    
    return NextResponse.json({
      success: false,
      message: "Network error connecting to LOB API",
      error: error.message,
      testResult: "Connection failed"
    }, { status: 500 });
  }
}