
import React from 'react';

interface CoinStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBuyCoins: (coinsToAdd: number, amount: number) => void;
}

export const CoinStoreModal: React.FC<CoinStoreModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const coinPacks = [
    { coins: 50, price: 29 },
    { coins: 150, price: 79 },
    { coins: 400, price: 199 },
    { coins: 1000, price: 449 },
  ];

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="bg-[#16131c] border border-orange-500/50 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl relative">

        <div className="flex justify-between items-center border-b border-gray-800 pb-3">
          <h3 className="text-sm font-black text-orange-500 uppercase tracking-wider">
            💰 Coin Store
          </h3>

          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="text-center py-2 space-y-2">
          <div className="text-3xl">🪙</div>

          <h4 className="text-sm font-bold text-white">
            Coin Purchases Coming Soon
          </h4>

          <p className="text-[11px] text-gray-400">
            Coin purchases are temporarily unavailable.
            Real payment support will be added soon.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {coinPacks.map((pack) => (
            <div
              key={pack.coins}
              className="p-3 rounded-xl border border-gray-800 bg-[#121017] text-center"
            >
              <div className="text-yellow-400 text-sm font-black">
                🟡 {pack.coins} Coins
              </div>

              <div className="text-xs font-bold text-white mt-1">
                ₹{pack.price}
              </div>

              <div className="text-[10px] text-orange-400 font-bold mt-2">
                COMING SOON
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-lg cursor-pointer"
        >
          Close
        </button>

        <p className="text-[10px] text-center text-gray-500">
          No payment will be charged and no coins will be added.
        </p>

      </div>
    </div>
  );
};
