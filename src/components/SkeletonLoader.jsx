// src/components/SkeletonLoader.jsx

export function SkeletonDashboard() {
  return (
    <div className="animate-pulse space-y-6 sm:space-y-8 w-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-100 shadow-sm space-y-3">
            <div className="h-3 w-28 bg-gray-200 rounded-md"></div>
            <div className="h-8 w-36 bg-gray-200 rounded-lg"></div>
            <div className="h-6 w-20 bg-gray-100 rounded-lg"></div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {[1, 2].map((i) => (
          <div key={i} className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-100 shadow-sm space-y-4">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100">
              <div className="h-6 w-36 bg-gray-200 rounded-lg"></div>
              <div className="h-7 w-20 bg-gray-100 rounded-lg"></div>
            </div>
            {[1, 2, 3].map((j) => (
              <div key={j} className="h-16 bg-gray-100 rounded-xl w-full"></div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonLista({ linhas = 5 }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden w-full animate-pulse p-4 sm:p-6 space-y-4">
      {Array.from({ length: linhas }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-b border-gray-100 last:border-b-0"
        >
          <div className="space-y-2 flex-1">
            <div className="h-4 w-48 max-w-[70%] bg-gray-200 rounded-md"></div>
            <div className="h-3 w-28 bg-gray-100 rounded-md"></div>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-7 w-20 bg-gray-200 rounded-lg"></div>
            <div className="h-8 w-24 bg-gray-100 rounded-lg"></div>
          </div>
        </div>
      ))}
    </div>
  );
}
