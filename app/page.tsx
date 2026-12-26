"use client";

import React, { useEffect, useState } from "react";
import { MESSAGE_FONTS } from "@/lib/fonts";
import { estimateMessageLines, MAX_MESSAGE_LINES } from "@/lib/messageFit";
import SavedAddressPicker from "@/components/SavedAddressPicker";
import Turnstile from "@/components/Turnstile";

interface SimpleAddress {
  name: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  zip: string;
}

interface AutocompleteSuggestion {
  id: string;
  placeId: string;
  primary_line: string;
  description: string;
}


export default function HomePage() {
  // NAME
  const [name, setName] = useState("");

  // ADDRESS fields
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");

  // AUTOCOMPLETE
  const [addressSearch, setAddressSearch] = useState("");
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // VERIFICATION
  const [isVerifying, setIsVerifying] = useState(false);
  const [addressVerified, setAddressVerified] = useState(false);
  const [verifiedAddress, setVerifiedAddress] = useState<SimpleAddress | null>(
    null
  );
  const [addressMessage, setAddressMessage] = useState<string | null>(null);

  // Suggested-address popup
  const [showSuggestionModal, setShowSuggestionModal] = useState(false);
  const [apiSuggestedAddress, setApiSuggestedAddress] =
    useState<SimpleAddress | null>(null);

  // IMAGE
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropArea, setCropArea] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const [imageNeedsCrop, setImageNeedsCrop] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isImageUploading, setIsImageUploading] = useState(false);
  const [imageMetadata, setImageMetadata] = useState<{
    cloudinaryUrl: string;
    publicId: string;
    supabaseUrl: string;
    filename: string;
  } | null>(null);

  // MESSAGE
  // `addressFont` controls the single font used for the address printed on the back.
  // The message itself is stored as HTML (`messageHtml`) and can contain multiple fonts/bullets.
  // `addressFont` is a CSS font-family name string.
  const [addressFont, setAddressFont] = useState<string>("Special Elite");
  const [currentMessageFont, setCurrentMessageFont] = useState<string>("Special Elite");
  const [message, setMessage] = useState("");
  const [messageHtml, setMessageHtml] = useState("");
  const [signature, setSignature] = useState("");
  const [signatureType, setSignatureType] = useState<'text' | 'upload' | 'draw'>('text');
  const [signatureImage, setSignatureImage] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [canvasRef, setCanvasRef] = useState<HTMLCanvasElement | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Bot check on the Pay step; null until solved (or always null when Turnstile is off).
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileRound, setTurnstileRound] = useState(0); // bump to get a fresh token
  const turnstileOn = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  // Signed-in customers can save the address to their account; guests check out the same way.
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);

  const maxMessageLength = 500;

  const backendBase = ""; // same origin

  const canUploadImage = addressVerified;
  const canWriteMessage = addressVerified && !!imagePreview;
  const messageFits = estimateMessageLines(message.trim()) <= MAX_MESSAGE_LINES;
  const canSubmit =
    canWriteMessage && message.trim().length > 0 && messageFits && !isSubmitting;

  // Reset image and message when address verification is lost
  useEffect(() => {
    if (!addressVerified) {
      setImagePreview("");
      setImageMetadata(null);
      setMessage("");
      setMessageHtml("");
      setSignature("");
    }
  }, [addressVerified]);

  // Reset message when image is removed
  useEffect(() => {
    if (!imagePreview) {
      setImageMetadata(null);
      setMessage("");
      setMessageHtml("");
      setSignature("");
    }
  }, [imagePreview]);

  // Image processing functions.
  // Lob prints a 4x6 postcard at 6.25 x 4.25 in including bleed, at 300 DPI.
  const PRINT_WIDTH = 1875;
  const PRINT_HEIGHT = 1275;
  const PRINT_ASPECT_RATIO = PRINT_WIDTH / PRINT_HEIGHT;
  // A crop narrower than this prints visibly soft.
  const MIN_CROP_WIDTH = 1200;

  function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error("We couldn't read this image. Please use a JPG or PNG."));
      img.src = src;
    });
  }

  function readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("We couldn't read this file."));
      reader.readAsDataURL(file);
    });
  }

  // Draws one region of the source image onto a print-size canvas.
  function renderPrintImage(
    img: HTMLImageElement,
    sx: number,
    sy: number,
    sw: number,
    sh: number
  ): string {
    const canvas = document.createElement("canvas");
    canvas.width = PRINT_WIDTH;
    canvas.height = PRINT_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get canvas context");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, PRINT_WIDTH, PRINT_HEIGHT);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, PRINT_WIDTH, PRINT_HEIGHT);
    return canvas.toDataURL("image/jpeg", 0.92);
  }

  // Centre-crops the photo to the postcard shape at print resolution.
  // Returns the untouched original too, so a later crop starts from full resolution.
  async function resizeAndCropImage(file: File): Promise<{ original: string; print: string }> {
    const original = await readFileAsDataUrl(file);
    const img = await loadImage(original);
    const w = img.naturalWidth;
    const h = img.naturalHeight;

    let sw = w;
    let sh = w / PRINT_ASPECT_RATIO;
    if (sh > h) {
      sh = h;
      sw = h * PRINT_ASPECT_RATIO;
    }
    if (sw < MIN_CROP_WIDTH) {
      throw new Error(
        `This photo is ${w}×${h} pixels and would print blurry. Please choose a larger photo (at least ${MIN_CROP_WIDTH} pixels wide).`
      );
    }
    return { original, print: renderPrintImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh) };
  }

  function applyCrop(imageX: number, imageY: number): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!originalImage) {
        resolve('');
        return;
      }

      const img = new Image();

      img.onload = () => {
        try {
          // The crop area is fixed at 20% from edges, 60% size
          // We need to calculate what part of the original image to extract
          const cropModalWidth = 500; // approximate modal width
          const cropModalHeight = 400; // approximate modal height
          
          // Scale image to fit in modal while maintaining aspect ratio
          const imgAspect = img.naturalWidth / img.naturalHeight;
          let displayWidth = cropModalWidth;
          let displayHeight = cropModalWidth / imgAspect;
          
          if (displayHeight > cropModalHeight) {
            displayHeight = cropModalHeight;
            displayWidth = cropModalHeight * imgAspect;
          }
          
          // Crop box dimensions (20% margins, 60% size)
          const cropBoxX = displayWidth * 0.2;
          const cropBoxY = displayHeight * 0.2;
          const cropBoxWidth = displayWidth * 0.6;
          const cropBoxHeight = displayHeight * 0.6;
          
          // Calculate which part of the original image is under the crop box
          const scaleX = img.naturalWidth / displayWidth;
          const scaleY = img.naturalHeight / displayHeight;
          
          // Account for image position offset
          const sourceX = Math.max(0, (cropBoxX - imageX) * scaleX);
          const sourceY = Math.max(0, (cropBoxY - imageY) * scaleY);
          const sourceWidth = Math.min(cropBoxWidth * scaleX, img.naturalWidth - sourceX);
          const sourceHeight = Math.min(cropBoxHeight * scaleY, img.naturalHeight - sourceY);
          
          if (sourceWidth <= 0 || sourceHeight <= 0) {
            resolve('');
            return;
          }
          resolve(renderPrintImage(img, sourceX, sourceY, sourceWidth, sourceHeight));
        } catch (error) {
          console.error('Error applying crop:', error);
          reject(error);
        }
      };
      
      img.onerror = (error) => {
        reject(new Error('Failed to load image for cropping'));
      };
      
      img.src = originalImage;
    });
  }

  // --------- AUTOCOMPLETE ---------

  // Large set of message fonts (user-requested). The editor applies these via
  // `document.execCommand('fontName', ...)`. We also load them for previews
  // and include a font loader when sending the HTML to the server.

  // Helper function to normalize address lines and prevent duplicate apt/unit info
  function normalizeAddress(line1: string, line2: string): { line1: string; line2: string } {
    try {
      let gotLine1 = line1 || "";
      let gotLine2 = line2 || "";

      // If line1 contains an apartment/unit token (Apt, Unit, #...), move it to line2
      // if line2 is empty. This prevents duplicates where both the autocomplete
      // suggestion and the place details include the unit.
      const unitRegex = /\b(?:Apt\.?|Apartment|Unit|#)\s*([\w-]+)\b/i;
      const m = gotLine1.match(unitRegex);
      if (m) {
        const fullMatch = m[0].trim();
        if (!gotLine2) {
          gotLine2 = fullMatch;
        }
        // remove the matched token from line1
        gotLine1 = gotLine1.replace(unitRegex, "").replace(/\s{2,}/g, " ").trim();
        // remove trailing commas
        gotLine1 = gotLine1.replace(/[,\s]+$/, "");
      }

      // If both lines include the same unit text, strip it from line1 so it
      // doesn't render twice.
      const normalize = (s: string) => s.replace(/[^\w]/g, "").toLowerCase();
      if (gotLine1 && gotLine2) {
        const n1 = normalize(gotLine1);
        const n2 = normalize(gotLine2);
        if (n2 && (n1.includes(n2) || n2.includes(n1))) {
          // remove occurrences of gotLine2 text from gotLine1
          const esc = gotLine2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          gotLine1 = gotLine1.replace(new RegExp(esc, "i"), "").replace(/\s{2,}/g, " ").trim();
        }
      }

      return { line1: gotLine1, line2: gotLine2 };
    } catch (err) {
      // if anything unexpected, fall back to raw values
      console.error("Address normalization error", err);
      return { line1: line1 || "", line2: line2 || "" };
    }
  }

  // When user types into the "Search address" box, hit /api/auto-complete-address
  useEffect(() => {
    if (addressSearch.trim().length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    let cancelled = false;

    async function run() {
      try {
        setIsSearching(true);
        const res = await fetch(
          `/api/auto-complete-address?query=${encodeURIComponent(
            addressSearch.trim()
          )}`
        );
        if (!res.ok) throw new Error("Autocomplete failed");
        const data = await res.json();
        if (!cancelled) {
          setSuggestions(data.suggestions || []);
          setShowSuggestions(true);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }

    // tiny debounce
    const t = setTimeout(run, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [addressSearch]);

  async function handleSuggestionClick(s: AutocompleteSuggestion) {
  try {
    // Immediately clear suggestions to prevent dropdown from showing again
    setShowSuggestions(false);
    setSuggestions([]);
    setIsSearching(false);
    
    // Update search field with selected suggestion (replace, don't append)
    setAddressSearch(s.description);
    setAddressVerified(false);
    setVerifiedAddress(null);
    setAddressMessage(null);

    const res = await fetch(
      `/api/address-from-place?placeId=${encodeURIComponent(s.placeId)}`
    );
    const data = await res.json();

    if (!res.ok) {
      console.error("place details error", data);
      setAddressMessage("Could not read full address from Google.");
      return;
    }

    // Normalize address to avoid duplicated unit/apartment info.
    const normalized = normalizeAddress(data.address_line1 || "", data.address_line2 || "");

    setLine1(normalized.line1);
    setLine2(normalized.line2);
    setCity(data.city || "");
    setState(data.state || "");
    setZip(data.zip || "");
  } catch (err) {
    console.error(err);
    setAddressMessage("Error while selecting address.");
  }
}


  // --------- VERIFY ADDRESS ---------

  async function handleVerifyAddress() {
    setAddressMessage(null);
    setAddressVerified(false);
    setVerifiedAddress(null);
    setApiSuggestedAddress(null);
    setShowSuggestionModal(false);

    if (!name || !line1 || !city || !state || !zip) {
      setAddressMessage("Please fill in name and full address.");
      return;
    }

    setIsVerifying(true);
    try {
      const res = await fetch(`${backendBase}/api/verify-address`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          address_line1: line1,
          address_line2: line2,
          city,
          state,
          zip,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setAddressMessage(
          data?.error || "Please check that the address is valid."
        );
        return;
      }

      // Accept both simple and "original/suggested" shapes
      if (data.suggested) {
        const suggested = data.suggested as SimpleAddress;
        setApiSuggestedAddress(suggested);
        setShowSuggestionModal(true);
        setAddressMessage("We found a more precise version of this address.");
      } else if (data.address) {
        const v = data.address as SimpleAddress;
        setVerifiedAddress(v);
        setAddressVerified(true);
        setAddressMessage("Address verified ✅");
      } else {
        // fallback: treat current fields as verified
        setVerifiedAddress({
          name,
          address_line1: line1,
          address_line2: line2 || undefined,
          city,
          state,
          zip,
        });
        setAddressVerified(true);
        setAddressMessage("Address verified ✅");
      }
    } catch (err) {
      console.error(err);
      setAddressMessage("Network error while verifying address.");
    } finally {
      setIsVerifying(false);
    }
  }

  function acceptSuggestedAddress() {
    if (!apiSuggestedAddress) return;
    
    // Normalize the suggested address to prevent duplicate apt/unit info
    const normalized = normalizeAddress(
      apiSuggestedAddress.address_line1,
      apiSuggestedAddress.address_line2 || ""
    );
    
    setLine1(normalized.line1);
    setLine2(normalized.line2);
    setCity(apiSuggestedAddress.city);
    setState(apiSuggestedAddress.state);
    setZip(apiSuggestedAddress.zip);

    // Update the verified address with normalized values
    const normalizedAddress = {
      ...apiSuggestedAddress,
      address_line1: normalized.line1,
      address_line2: normalized.line2 || undefined
    };
    
    setVerifiedAddress(normalizedAddress);
    setAddressVerified(true);
    setShowSuggestionModal(false);
    setAddressMessage("Using suggested address ✅");
  }

  function keepOriginalAddress() {
    const original: SimpleAddress = {
      name,
      address_line1: line1,
      address_line2: line2 || undefined,
      city,
      state,
      zip,
    };
    setVerifiedAddress(original);
    setAddressVerified(true);
    setShowSuggestionModal(false);
    setAddressMessage("Using the address you entered.");
  }

  // --------- IMAGE + MESSAGE ---------

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    setImageError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!file.type.startsWith("image/")) {
      setImageError("Please select a JPG or PNG image.");
      return;
    }

    // Show loading state
    setIsImageUploading(true);
    
    try {
      // Create a local preview only (don't upload yet)
      const { original, print } = await resizeAndCropImage(file);
      setImagePreview(print);
      setOriginalImage(original);
      
      // Store the file for later upload after checkout
      setImageMetadata({
        cloudinaryUrl: '', // Will be uploaded after checkout
        publicId: '',
        supabaseUrl: '',
        filename: file.name,
      });
      
      // Clear error state
      setImageError(null);
      setImageNeedsCrop(false);
      setShowCropModal(false);
      
    } catch (error) {
      console.error('Error processing image:', error);
      setImageError(error instanceof Error ? error.message : "Error processing image. Please try again.");
    } finally {
      setIsImageUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !verifiedAddress) return;

    setSubmitError(null);
    setIsSubmitting(true);

    try {
      // Upload image to Cloudinary before creating checkout session
      let cloudinaryUrl = imagePreview;
      let publicId = '';
      
      if (imagePreview && imagePreview.startsWith('data:')) {
        // Convert base64 to blob and upload
        const blob = await fetch(imagePreview).then(r => r.blob());
        const formData = new FormData();
        formData.append('image', blob, imageMetadata?.filename || 'image.jpg');
        
        const uploadResponse = await fetch('/api/upload-image', {
          method: 'POST',
          body: formData,
        });
        
        if (!uploadResponse.ok) {
          throw new Error('Failed to upload image');
        }
        
        const uploadResult = await uploadResponse.json();
        cloudinaryUrl = uploadResult.cloudinaryUrl;
        publicId = uploadResult.publicId;
      }

      const res = await fetch(`${backendBase}/api/create-checkout-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: verifiedAddress,
          photoUrl: cloudinaryUrl,
          photoPublicId: publicId,
          message,
          messageHtml,
          signature,
          messageFont: currentMessageFont,
          turnstileToken,
          saveAddress: Boolean(accountEmail) && saveAddress,
        }),
      });
      // The server has used this bot-check token; get a new one in case of a retry.
      if (turnstileOn) setTurnstileRound((r) => r + 1);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(data?.error || "Something went wrong.");
        setIsSubmitting(false);
        return;
      }

      if (data.url) {
        window.location.href = data.url;
      } else {
        setSubmitError("Payment session URL missing.");
        setIsSubmitting(false);
      }
    } catch (err) {
      console.error(err);
      setSubmitError("Network error while creating checkout.");
      setIsSubmitting(false);
    }
  }

  const heroRecipientName = name || "Your friend";
  const heroLocation =
    city && state ? `${city}, ${state}` : "Somewhere in the United States";

  return (
    <div className="page-root">
      <div className="main-container">
        <header className="hero section">
          <div className="hero-card">
            <div className="hero-avatar">
              <span className="hero-avatar-initial">
                {heroRecipientName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="hero-text">
              <h1 className="hero-title">{heroRecipientName}&apos;s Postbox</h1>
              <p className="hero-handle">@postcardly</p>
              <p className="hero-description">
                Upload a photo and we&apos;ll send a real postcard to{" "}
                <span className="hero-location">{heroLocation}</span>.
              </p>
            </div>
          </div>
        </header>

        <form className="flow" onSubmit={handleSubmit}>
          {/* STEP INDICATOR */}
          <div className="step-indicator">
            <div className={`step ${addressVerified ? 'step-complete' : 'step-active'}`}>
              <div className="step-circle">1</div>
              <div className="step-label">Recipient</div>
            </div>
            <div className={`step ${imagePreview && addressVerified ? 'step-complete' : imagePreview ? 'step-active' : 'step-inactive'}`}>
              <div className="step-circle">2</div>
              <div className="step-label">Image</div>
            </div>
            <div className={`step ${canWriteMessage ? 'step-active' : 'step-inactive'}`}>
              <div className="step-circle">3</div>
              <div className="step-label">Message</div>
            </div>
            <div className={`step ${canSubmit ? 'step-active' : 'step-inactive'}`}>
              <div className="step-circle">4</div>
              <div className="step-label">Send</div>
            </div>
          </div>

          {/* STEP 1 – NAME + ADDRESS */}
          <section className="card section step-section">
            <div className="section-header">
              <h2 className="section-title">
                <span className="step-number">1</span>
                Recipient details
              </h2>
              <p className="section-subtitle">
                Start with who you&apos;re sending this to, then pick the address.
              </p>
            </div>

            <SavedAddressPicker
              onAccount={setAccountEmail}
              onPick={(a) => {
                // Saved addresses were verified when they were saved.
                setName(a.name);
                setLine1(a.line1);
                setLine2(a.line2);
                setCity(a.city);
                setState(a.state);
                setZip(a.zip);
                setVerifiedAddress({
                  name: a.name,
                  address_line1: a.line1,
                  address_line2: a.line2 || undefined,
                  city: a.city,
                  state: a.state,
                  zip: a.zip,
                });
                setAddressVerified(true);
                setAddressMessage("Using a saved address ✅");
              }}
            />

            <div className="field">
              <label>
                Name<span className="required">*</span>
              </label>
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setAddressVerified(false);
                  setVerifiedAddress(null);
                }}
                placeholder="Anna Smith"
              />
            </div>

            <div className="address-subcard">
              <div className="address-subcard-header">
                <span>Address</span>
                {addressVerified && (
                  <span className="address-status-chip">Verified</span>
                )}
              </div>

              <div className="field">
                <label>Search address (autocomplete)</label>
                <div className="autocomplete-wrapper">
                  <input
                    value={addressSearch}
                    onChange={(e) => {
                      const newValue = e.target.value;
                      setAddressSearch(newValue);
                      
                      // Clear previous state when user types
                      if (newValue !== addressSearch) {
                        setAddressVerified(false);
                        setVerifiedAddress(null);
                        // Only show suggestions if user is actually typing something new
                        if (newValue.length > 2) {
                          setShowSuggestions(true);
                        } else {
                          setShowSuggestions(false);
                          setSuggestions([]);
                        }
                      }
                    }}
                    onFocus={() => {
                      // Only show suggestions if there are actual suggestions to show
                      if (suggestions.length > 0 && addressSearch.length > 2) {
                        setShowSuggestions(true);
                      }
                    }}
                    onBlur={() => {
                      // Hide suggestions after a delay to allow click events
                      setTimeout(() => setShowSuggestions(false), 150);
                    }}
                    placeholder="Start typing the street address…"
                  />
                  {isSearching && (
                    <span className="autocomplete-spinner">…</span>
                  )}
                  {showSuggestions && suggestions.length > 0 && (
                    <div className="autocomplete-list">
                      {suggestions.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className="autocomplete-item"
                          onClick={() => handleSuggestionClick(s)}
                        >
                          <div className="primary-line">{s.primary_line}</div>
                          <div className="secondary-line">{s.description}</div>

                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="field">
                <label>
                  Address line 1<span className="required">*</span>
                </label>
                <input
                  value={line1}
                  onChange={(e) => {
                    setLine1(e.target.value);
                    setAddressVerified(false);
                  }}
                  placeholder="123 Main St"
                />
              </div>

              <div className="field">
                <label>Address line 2 (optional)</label>
                <input
                  value={line2}
                  onChange={(e) => {
                    setLine2(e.target.value);
                    setAddressVerified(false);
                  }}
                  placeholder="Apt 4B"
                />
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>
                    City<span className="required">*</span>
                  </label>
                  <input
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      setAddressVerified(false);
                    }}
                    placeholder="Brooklyn"
                  />
                </div>
                <div className="field">
                  <label>
                    State<span className="required">*</span>
                  </label>
                  <select
                    value={state}
                    onChange={(e) => {
                      setState(e.target.value);
                      setAddressVerified(false);
                    }}
                  >
                    <option value="">Select state</option>
                    {[
                      ["AL","Alabama"],["AK","Alaska"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],["FL","Florida"],["GA","Georgia"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],["NC","North Carolina"],["ND","North Dakota"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],["PA","Pennsylvania"],["RI","Rhode Island"],["SC","South Carolina"],["SD","South Dakota"],["TN","Tennessee"],["TX","Texas"],["UT","Utah"],["VT","Vermont"],["VA","Virginia"],["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"]
                    ].map(([abbr,name])=> (
                      <option key={abbr as string} value={abbr as string}>{name} ({abbr})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>
                  ZIP<span className="required">*</span>
                </label>
                <input
                  value={zip}
                  onChange={(e) => {
                    setZip(e.target.value);
                    setAddressVerified(false);
                  }}
                  placeholder="10001"
                />
              </div>

              <button
                type="button"
                className="btn primary"
                onClick={handleVerifyAddress}
                disabled={isVerifying}
              >
                {isVerifying ? "Verifying…" : "Verify address"}
              </button>

              {addressMessage && (
                <p
                  className={
                    "status-text " +
                    (addressVerified ? "status-ok" : "status-bad")
                  }
                >
                  {addressMessage}
                </p>
              )}

              {verifiedAddress && (
                <div className="address-preview">
                  <p>{verifiedAddress.name}</p>
                  <p>{verifiedAddress.address_line1}</p>
                  {verifiedAddress.address_line2 && (
                    <p>{verifiedAddress.address_line2}</p>
                  )}
                  <p>
                    {verifiedAddress.city}, {verifiedAddress.state}{" "}
                    {verifiedAddress.zip}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* STEP 2 – IMAGE (only shown after address verification) */}
          {canUploadImage && (
            <section className="card section step-section">
              <div className="section-header">
                <h2 className="section-title">
                  <span className="step-number">2</span>
                  Front image
                </h2>
                <p className="section-subtitle">Upload the photo you want printed on the front.</p>
              </div>

              <label className={`upload-dropzone ${isImageUploading ? 'uploading' : ''}`}>
                {isImageUploading ? (
                  <div className="upload-placeholder">
                    <span className="upload-camera">⏳</span>
                    <span>Uploading image...</span>
                  </div>
                ) : imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Postcard front preview"
                    className="upload-preview-img"
                  />
                ) : (
                  <div className="upload-placeholder">
                    <span className="upload-camera">📷</span>
                    <span>Click to upload a photo (JPG/PNG)</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  disabled={isImageUploading}
                  style={{ display: "none" }}
                />
              </label>

              {imageError && <p className="status-text status-bad">{imageError}</p>}
            </section>
          )}

          {/* STEP 3 – MESSAGE (only shown after address verified AND image uploaded) */}
          {canWriteMessage && (
            <section className="card section step-section">
              <div className="section-header">
                <h2 className="section-title">
                  <span className="step-number">3</span>
                  Message & Design
                </h2>
                <p className="section-subtitle">Customize your message and choose fonts for the postcard.</p>
              </div>

              <div className="field field-row">
                <label>Address font</label>
                <select value={addressFont} onChange={(e) => setAddressFont(e.target.value)}>
                  {[
                    "Special Elite",
                    "Playfair Display",
                    "Inter",
                    "Lora",
                    "Courier New",
                  ].map((f) => (
                    <option key={f} value={f} style={{ fontFamily: f }}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field field-row">
                <label>Message font</label>
                <select
                  value={currentMessageFont}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    
                    setCurrentMessageFont(val);
                    
                    const editor = document.querySelector('.rich-editor') as HTMLElement;
                    if (!editor) return;
                    
                    // Focus the editor first
                    editor.focus();
                    
                    // Get current selection
                    const selection = window.getSelection();
                    if (selection && selection.rangeCount > 0 && !selection.isCollapsed) {
                      // Apply font to selected text using span wrapper
                      try {
                        const range = selection.getRangeAt(0);
                        const span = document.createElement('span');
                        span.style.fontFamily = val;
                        
                        // Wrap selected content
                        try {
                          range.surroundContents(span);
                        } catch (e) {
                          // If surroundContents fails, extract and wrap
                          const contents = range.extractContents();
                          span.appendChild(contents);
                          range.insertNode(span);
                        }
                        
                        // Clear selection
                        selection.removeAllRanges();
                      } catch {
                        // Fallback to execCommand
                        document.execCommand("fontName", false, val);
                      }
                    } else {
                      // If no selection, apply to the entire editor
                      editor.style.fontFamily = val;
                      // Also set as default for new text
                      editor.style.setProperty('--default-font', val);
                    }
                    
                    // Trigger input event to update state
                    editor.dispatchEvent(new Event('input', { bubbles: true }));
                  }}
                >
                  <option value="">Select font</option>
                  {MESSAGE_FONTS.map((f) => (
                    <option key={f} value={f} style={{ fontFamily: f }}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              {/* Simple Rich Text Editor */}
              <div className="field">
                <label>Your message</label>
                <div className="simple-editor">
                  <div className="simple-editor-toolbar">
                    <span className="toolbar-label">Use the toolbar to change fonts, alignment, or add lists.</span>
                    <div className="toolbar-divider"></div>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('bold', false);
                      }}
                      title="Bold"
                    >
                      <strong>B</strong>
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('italic', false);
                      }}
                      title="Italic"
                    >
                      <em>I</em>
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('underline', false);
                      }}
                      title="Underline"
                    >
                      <u>U</u>
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        const selection = window.getSelection();
                        if (selection && selection.rangeCount > 0) {
                          const range = selection.getRangeAt(0);
                          const span = document.createElement('span');
                          span.style.fontSize = 'larger';
                          try {
                            const contents = range.extractContents();
                            span.appendChild(contents);
                            range.insertNode(span);
                          } catch (e) {
                            console.error('Font size increase error:', e);
                          }
                        }
                      }}
                      title="Increase font size"
                    >
                      A+
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        const selection = window.getSelection();
                        if (selection && selection.rangeCount > 0) {
                          const range = selection.getRangeAt(0);
                          const span = document.createElement('span');
                          span.style.fontSize = 'smaller';
                          try {
                            const contents = range.extractContents();
                            span.appendChild(contents);
                            range.insertNode(span);
                          } catch (e) {
                            console.error('Font size decrease error:', e);
                          }
                        }
                      }}
                      title="Decrease font size"
                    >
                      A-
                    </button>
                    <div className="toolbar-divider"></div>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('justifyLeft', false);
                      }}
                      title="Align Left"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M3 3h18v2H3V3zm0 4h12v2H3V7zm0 4h18v2H3v-2zm0 4h12v2H3v-2zm0 4h18v2H3v-2z"/>
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('justifyCenter', false);
                      }}
                      title="Align Center"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M3 3h18v2H3V3zm3 4h12v2H6V7zm-3 4h18v2H3v-2zm3 4h12v2H6v-2zm-3 4h18v2H3v-2z"/>
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('justifyRight', false);
                      }}
                      title="Align Right"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M3 3h18v2H3V3zm6 4h12v2H9V7zm-6 4h18v2H3v-2zm6 4h12v2H9v-2zm-6 4h18v2H3v-2z"/>
                      </svg>
                    </button>
                    <div className="toolbar-divider"></div>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('insertOrderedList', false);
                      }}
                      title="Numbered List"
                    >
                      1. 
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('insertUnorderedList', false);
                      }}
                      title="Bulleted List"
                    >
                      • 
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('outdent', false);
                      }}
                      title="Decrease Indent"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="21" y1="6" x2="9" y2="6"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                        <line x1="21" y1="18" x2="9" y2="18"/>
                        <polyline points="5 12 3 10 5 8"/>
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="editor-btn"
                      onClick={() => {
                        document.execCommand('indent', false);
                      }}
                      title="Increase Indent"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="21" y1="6" x2="9" y2="6"/>
                        <line x1="21" y1="12" x2="9" y2="12"/>
                        <line x1="21" y1="18" x2="9" y2="18"/>
                        <polyline points="3 8 5 10 3 12"/>
                      </svg>
                    </button>
                  </div>
                  <div
                    contentEditable="true"
                    className="simple-text-editor"
                    data-placeholder="Hello there!"
                    style={{
                      minHeight: '120px',
                      padding: '12px',
                      border: '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontFamily: currentMessageFont || 'Special Elite',
                      fontSize: '16px',
                      lineHeight: '1.5'
                    }}
                    onInput={(e) => {
                      const target = e.currentTarget as HTMLDivElement;
                      const text = target.innerText || "";
                      const html = target.innerHTML;
                      
                      if (text.length <= maxMessageLength) {
                        setMessage(text);
                        setMessageHtml(html);
                      } else {
                        e.preventDefault();
                      }
                    }}
                  />
                </div>
                <p className="char-count">
                  {message.length}/{maxMessageLength} characters
                </p>
                {!messageFits && (
                  <p className="char-count" style={{ color: '#dc2626' }}>
                    Too many lines to fit on the postcard. Please remove some line breaks.
                  </p>
                )}
              </div>

              <div className="message-container">
                <div className="postcard-preview">
                  <div className={"postcard-back"}>
                    <div className="postcard-left">
                      <div 
                        className="postcard-message"
                        style={{ fontFamily: currentMessageFont || 'Special Elite' }}
                      >
                        {messageHtml || message ? (
                          <div dangerouslySetInnerHTML={{ __html: messageHtml || message }} />
                        ) : (
                          <span style={{ color: '#9ca3af' }}>Hello there!</span>
                        )}
                      </div>
                      
                      {/* Signature display */}
                      {signature && (
                        <div className="postcard-signature">
                          <div className="signature-text" style={{ fontFamily: currentMessageFont || 'cursive' }}>— {signature}</div>
                        </div>
                      )}
                    </div>
                    <div className="postcard-right" style={{ fontFamily: addressFont }}>
                      <div className="stamp-placeholder">STAMP</div>
                      <div className="address-lines">
                        {verifiedAddress ? (
                          <>
                            <div className="address-text">{verifiedAddress.name}</div>
                            <div className="address-text">{verifiedAddress.address_line1}</div>
                            {verifiedAddress.address_line2 && (
                              <div className="address-text">{verifiedAddress.address_line2}</div>
                            )}
                            <div className="address-text">
                              {verifiedAddress.city}, {verifiedAddress.state} {verifiedAddress.zip}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="address-placeholder">1246 W 30th</div>
                            <div className="address-placeholder">Address Line 1</div>
                            <div className="address-placeholder">City, State</div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="field">
                <label htmlFor="signature-text">Signature (optional)</label>
                <input
                  id="signature-text"
                  disabled={!canWriteMessage}
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  maxLength={100}
                  placeholder="Your name or initials"
                  style={{ fontFamily: currentMessageFont || 'cursive' }}
                />
              </div>
            </section>
          )}

          {/* SUBMIT - only show after all steps are complete */}
          {canSubmit && (
            <section className="card section step-section submit-section">
              <div className="section-header">
                <h2 className="section-title">
                  <span className="step-number">4</span>
                  Send your postcard
                </h2>
                <p className="section-subtitle">Ready to send? Review and place your order.</p>
              </div>
              {accountEmail ? (
                <label className="field" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                    style={{ width: "auto" }}
                  />
                  Save this address to my account
                </label>
              ) : (
                <p className="section-subtitle">
                  Checking out as a guest. <a href="/login?next=/">Sign in</a> to save addresses and see past orders.
                </p>
              )}
              {turnstileOn && (
                <Turnstile
                  key={turnstileRound}
                  siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                  onToken={setTurnstileToken}
                />
              )}
              <button
                type="submit"
                className="btn primary big"
                disabled={turnstileOn && !turnstileToken}
              >
                {isSubmitting ? "Creating checkout…" : "Send postcard ($4.00)"}
              </button>
              <p className="section-subtitle" style={{ fontSize: 12, marginTop: 8 }}>
                By sending, you agree to our <a href="/terms">Terms</a> and{" "}
                <a href="/privacy">Privacy policy</a>. See the <a href="/refunds">refund policy</a>.
              </p>
              {submitError && (
                <p className="status-text status-bad">{submitError}</p>
              )}
            </section>
          )}
        </form>
      </div>

      {/* Image Crop Modal */}
      {showCropModal && originalImage && (
        <div className="modal-overlay">
          <div className="modal-card crop-modal">
            <h3>Adjust your image</h3>
            <p className="modal-text">
              Your image doesn&apos;t quite fit postcard dimensions. Drag to select the area you want to show.
            </p>
            <div className="crop-container">
              <div className="crop-image-wrapper">
                <img 
                  src={originalImage} 
                  alt="Original image" 
                  className="crop-image"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    
                    const startX = e.clientX;
                    const startY = e.clientY;
                    const img = e.currentTarget;
                    const currentTransform = img.style.transform || 'translate(0px, 0px)';
                    
                    // Parse current position
                    const matches = currentTransform.match(/translate\((-?\d+(?:\.\d+)?)px,\s*(-?\d+(?:\.\d+)?)px\)/);
                    const currentX = matches ? parseFloat(matches[1]) : 0;
                    const currentY = matches ? parseFloat(matches[2]) : 0;
                    
                    const handleMouseMove = (moveEvent: MouseEvent) => {
                      const deltaX = moveEvent.clientX - startX;
                      const deltaY = moveEvent.clientY - startY;
                      
                      const newX = currentX + deltaX;
                      const newY = currentY + deltaY;
                      
                      img.style.transform = `translate(${newX}px, ${newY}px)`;
                    };
                    
                    const handleMouseUp = () => {
                      document.removeEventListener('mousemove', handleMouseMove);
                      document.removeEventListener('mouseup', handleMouseUp);
                    };
                    
                    document.addEventListener('mousemove', handleMouseMove);
                    document.addEventListener('mouseup', handleMouseUp);
                  }}
                />
                {/* Fixed crop selector - doesn't move */}
                <div 
                  className="crop-selector"
                  style={{
                    left: '20%',
                    top: '20%',
                    width: '60%',
                    height: '60%'
                  }}
                />
              </div>
            </div>
            <div className="modal-actions">
              <button 
                type="button"
                onClick={() => {
                  setShowCropModal(false);
                  setImageNeedsCrop(false);

                }}
                className="modal-btn modal-btn-secondary"
              >
                Use as is
              </button>
              <button 
                type="button"
                onClick={async () => {
                  try {
                    if (!originalImage) {
                      console.error('No original image available');
                      alert('No image available for cropping');
                      return;
                    }
                    
                    // Get current image position from transform
                    const img = document.querySelector('.crop-image') as HTMLImageElement;
                    let currentX = 0, currentY = 0;
                    
                    if (img && img.style.transform) {
                      const matches = img.style.transform.match(/translate\((-?\d+(?:\.\d+)?)px,\s*(-?\d+(?:\.\d+)?)px\)/);
                      if (matches) {
                        currentX = parseFloat(matches[1]);
                        currentY = parseFloat(matches[2]);
                      }
                    }
                    
                    const croppedImage = await applyCrop(currentX, currentY);
                    
                    if (croppedImage && croppedImage.length > 100) {
                      setImagePreview(croppedImage);
                      setShowCropModal(false);
                      setImageNeedsCrop(false);
                    } else {
                      console.error('Failed to generate cropped image or image is too small');
                      alert('Failed to crop image. Please try again.');
                    }
                  } catch (error) {
                    console.error('Error in crop button handler:', error);
                    alert('Unexpected error. Please try again.');
                  }
                }}
                className="modal-btn modal-btn-primary"
              >
                Apply crop
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suggested address modal */}
      {showSuggestionModal && apiSuggestedAddress && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h3>Use suggested address?</h3>
            <p className="modal-text">
              Your address provider found a more precise match. You can use it,
              or keep exactly what you typed.
            </p>
            <div className="modal-columns">
              <div>
                <h4>Suggested</h4>
                <div className="modal-address">
                  <p>{apiSuggestedAddress.name || name}</p>
                  <p>{apiSuggestedAddress.address_line1}</p>
                  {apiSuggestedAddress.address_line2 && (
                    <p>{apiSuggestedAddress.address_line2}</p>
                  )}
                  <p>
                    {apiSuggestedAddress.city}, {apiSuggestedAddress.state}{" "}
                    {apiSuggestedAddress.zip}
                  </p>
                </div>
              </div>
              <div>
                <h4>Original</h4>
                <div className="modal-address">
                  <p>{name}</p>
                  <p>{line1}</p>
                  {line2 && <p>{line2}</p>}
                  <p>
                    {city}, {state} {zip}
                  </p>
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn"
                onClick={keepOriginalAddress}
              >
                Keep mine
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={acceptSuggestedAddress}
              >
                Use suggested
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
