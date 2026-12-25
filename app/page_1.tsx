"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";

// 1. Import ReactQuill dynamically
const ReactQuill = dynamic(
  () => import("react-quill"),
  { ssr: false }
);

// Types
interface SimpleAddress {
  name: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  zip: string;
}

export default function WizardPage() {
  // --- STATE: STEPPER ---
  const [currentStep, setCurrentStep] = useState(1);

  // --- STATE: ADDRESS (Step 1) ---
  const [name, setName] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");
  const [addressVerified, setAddressVerified] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [addressMsg, setAddressMsg] = useState("");

  // --- STATE: IMAGE (Step 2) ---
  const [frontImage, setFrontImage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // --- STATE: MESSAGE (Step 3) ---
  const [messageHtml, setMessageHtml] = useState("");
  // Default content with default font class
  const [editorValue, setEditorValue] = useState("<p class='ql-font-special-elite'>Hello there!</p>");

  // --- REGISTER QUILL FONTS ---
  useEffect(() => {
    const registerFonts = async () => {
      if (typeof window !== 'undefined') {
        const Quill = (await import('react-quill')).Quill;
        const Font = Quill.import('formats/font') as any;
        Font.whitelist = [
          "special-elite",
          "caveat",
          "dancing-script",
          "shadows-into-light",
          "indie-flower",
          "pacifico",
        ];
        Quill.register(Font, true);
      }
    };
    registerFonts();
  }, []);

  // --- HANDLERS ---

  // Step 1: Verify Address
  const handleVerify = async () => {
    setIsVerifying(true);
    setAddressMsg("");
    try {
      // Simulating API call
      await new Promise(r => setTimeout(r, 800)); 
      
      if (name && line1 && city && state && zip) {
        setAddressVerified(true);
        setAddressMsg("Address Verified ✅");
        setTimeout(() => setCurrentStep(2), 500);
      } else {
        setAddressMsg("Please fill in all required fields.");
      }
    } catch (e) {
      setAddressMsg("Verification failed.");
    } finally {
      setIsVerifying(false);
    }
  };

  // Step 2: Upload Image
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setFrontImage(ev.target?.result as string);
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  // Step 3: Message (Quill Config)
  const modules = {
    toolbar: [
      [{ 'font': [
          "special-elite",
          "caveat",
          "dancing-script",
          "shadows-into-light",
          "indie-flower",
          "pacifico",
        ] 
      }],
      [{ 'align': [] }],               
      [{ 'list': 'ordered'}, { 'list': 'bullet' }], 
      [{ 'indent': '-1'}, { 'indent': '+1' }],      
      ['clean'] 
    ],
  };

  const formats = [
    'font', 'align', 'list', 'bullet', 'indent'
  ];

  // --- RENDER ---
  return (
    <div className="w-full">
      
      {/* --- STEP 1: ADDRESS --- */}
      <div className={`step-card ${currentStep === 1 ? 'active' : currentStep > 1 ? 'completed' : ''}`}>
        <div className="step-header">
          <div className="step-number">{currentStep > 1 ? '✓' : '1'}</div>
          <h2 className="step-title">Who is this postcard for?</h2>
        </div>

        <div className={`${currentStep !== 1 ? 'hidden' : 'block'}`}>
          <div className="form-group">
            <label className="form-label">Recipient Name</label>
            <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Grandma Smith" />
          </div>

          <div className="form-group">
            <label className="form-label">Address Line 1</label>
            <input className="form-input" value={line1} onChange={e => setLine1(e.target.value)} placeholder="1234 Maple Ave" />
          </div>
          
          <div className="form-group">
            <label className="form-label">Address Line 2</label>
            <input className="form-input" value={line2} onChange={e => setLine2(e.target.value)} placeholder="Apt 5B" />
          </div>

          <div className="grid grid-cols-6 gap-4">
            <div className="col-span-3 form-group">
              <label className="form-label">City</label>
              <input className="form-input" value={city} onChange={e => setCity(e.target.value)} />
            </div>
            <div className="col-span-1 form-group">
              <label className="form-label">State</label>
              <input className="form-input" value={state} onChange={e => setState(e.target.value)} />
            </div>
            <div className="col-span-2 form-group">
              <label className="form-label">ZIP</label>
              <input className="form-input" value={zip} onChange={e => setZip(e.target.value)} />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <button 
              onClick={handleVerify} 
              disabled={isVerifying}
              className="btn btn-primary"
            >
              {isVerifying ? "Verifying..." : "Verify Address & Next"}
            </button>
            {addressMsg && <span className={addressVerified ? "text-green-600 font-medium" : "text-red-600"}>{addressMsg}</span>}
          </div>
        </div>

        {/* Summary view for completed step */}
        {currentStep > 1 && (
          <div className="pl-12 text-sm text-slate-600">
            <strong>{name}</strong> • {city}, {state}
            <button onClick={() => setCurrentStep(1)} className="ml-4 text-indigo-600 hover:underline">Edit</button>
          </div>
        )}
      </div>

      {/* --- STEP 2: FRONT IMAGE --- */}
      <div className={`step-card ${currentStep === 2 ? 'active' : currentStep > 2 ? 'completed' : ''}`}>
        <div className="step-header">
          <div className="step-number">{currentStep > 2 ? '✓' : '2'}</div>
          <h2 className="step-title">Choose the front image</h2>
        </div>

        <div className={`${currentStep !== 2 ? 'hidden' : 'block'}`}>
          {!frontImage ? (
            <label className="upload-zone block">
              <span className="text-4xl block mb-2">📷</span>
              <span className="font-medium text-slate-600">Click to upload a photo</span>
              <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
              {isUploading && <p className="mt-2 text-indigo-600">Uploading...</p>}
            </label>
          ) : (
            <div className="text-center">
              <img src={frontImage} alt="Preview" className="preview-image mx-auto mb-4" />
              <div className="flex justify-center gap-3">
                <button onClick={() => setFrontImage(null)} className="btn btn-secondary">Change Image</button>
                <button onClick={() => setCurrentStep(3)} className="btn btn-primary">Looks Good, Next &rarr;</button>
              </div>
            </div>
          )}
        </div>

        {currentStep > 2 && frontImage && (
          <div className="pl-12 flex items-center gap-4">
             <img src={frontImage} className="w-16 h-12 object-cover rounded border" />
             <span className="text-sm text-green-600 font-medium">Image uploaded</span>
             <button onClick={() => setCurrentStep(2)} className="text-indigo-600 text-sm hover:underline">Edit</button>
          </div>
        )}
      </div>

      {/* --- STEP 3: MESSAGE & BACK --- */}
      <div className={`step-card ${currentStep === 3 ? 'active' : ''}`}>
        <div className="step-header">
          <div className="step-number">3</div>
          <h2 className="step-title">Write your message</h2>
        </div>

        <div className={`${currentStep !== 3 ? 'hidden' : 'block'}`}>
          <p className="mb-4 text-slate-500 text-sm">
            Use the toolbar to change fonts, alignment, or add lists.
          </p>
          
          {/* EDITOR */}
          <div className="bg-white">
            <ReactQuill 
              theme="snow"
              value={editorValue}
              onChange={(content) => {
                setEditorValue(content);
                setMessageHtml(content);
              }}
              modules={modules}
              formats={formats}
            />
          </div>

          {/* LIVE PREVIEW OF BACK */}
          <div className="mt-8">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-400 mb-2">Postcard Back Preview</h3>
            <div className="postcard-preview-container overflow-x-auto">
              <div className="postcard-back">
                
                {/* LEFT: MESSAGE (Rendered HTML) */}
                <div className="pc-message-area">
                   {/* We use ql-editor-content class to inherit Quill styles in preview */}
                   <div 
                     className="ql-editor-content h-full w-full break-words"
                     dangerouslySetInnerHTML={{ __html: messageHtml }}
                   />
                </div>

                {/* RIGHT: ADDRESS */}
                <div className="pc-address-area">
                  <div className="pc-stamp">STAMP</div>
                  <div className="pc-lines">
                    <div className="pc-line">{name || "Recipient Name"}</div>
                    <div className="pc-line">{line1 || "Address Line 1"}</div>
                    {line2 && <div className="pc-line">{line2}</div>}
                    <div className="pc-line">
                      {city || "City"}, {state || "State"} {zip}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>

          {/* SUBMIT */}
          <div className="mt-8 flex justify-end border-t pt-6">
            <button 
              className="btn btn-primary text-lg px-8 py-3 shadow-lg"
              onClick={() => alert("Submitting order with HTML payload...")}
            >
              Pay & Send Postcard ($4.00)
            </button>
          </div>

        </div>
      </div>

    </div>
  );
}