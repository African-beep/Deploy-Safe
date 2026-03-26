import React, { useState } from 'react';
import { X, Upload, CheckCircle } from 'lucide-react';

const PaymentModal = ({ isOpen, onClose, planName = "Pro Audit", userId }) => {
  const [step, setStep] = useState(1); 
  const [reference, setReference] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch('http://localhost:5000/api/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userId,        
          referenceId: reference, 
          provider: 'manual_mobile_money' 
        })
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Submission failed");

      alert("Proof submitted! We will verify and unlock your account shortly.");
      onClose();
      
    } catch (error) {
      console.error("Submission Error:", error);
      alert(error.message || "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        
        <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h3 className="font-semibold text-gray-900">Unlock {planName}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="p-6">
          {step === 1 ? (
            <>
              <div className="text-center mb-6">
                <p className="text-sm text-gray-500">Submit your verification details below.</p>
              </div>

              <button 
                onClick={() => setStep(2)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-xl transition-all shadow-lg shadow-blue-600/20"
              >
                Proceed to Upload
              </button>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="text-center mb-4">
                <h4 className="font-medium text-gray-900">Verify Transaction</h4>
                <p className="text-xs text-gray-500">Upload screenshot or enter ref ID</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Transaction Ref / ID</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. R450098221"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                />
              </div>

              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 flex flex-col items-center justify-center text-gray-400 hover:border-blue-400 hover:bg-blue-50 transition-colors cursor-pointer">
                <Upload size={24} className="mb-2" />
                <span className="text-xs">Click to upload screenshot</span>
              </div>

              <div className="flex gap-3 mt-6">
                <button 
                  type="button" 
                  onClick={() => setStep(1)}
                  className="flex-1 px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium"
                >
                  Back
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium shadow-lg shadow-green-600/20 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? 'Verifying...' : <><CheckCircle size={16} /> Submit Proof</>}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentModal;