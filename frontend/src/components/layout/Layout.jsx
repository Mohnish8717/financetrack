import React, { useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import SocketConnector from './SocketConnector';

const Layout = ({ children }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={() => setIsSidebarOpen(false)} 
      />
      
      <div className="flex-1 flex flex-col min-w-0 ml-0 md:ml-[260px]">
        <Header onMenuClick={() => setIsSidebarOpen(true)} />
        <main className="flex-1 min-h-0 py-lg px-md md:p-xl">
          <SocketConnector>
            {children}
          </SocketConnector>
        </main>
      </div>
    </div>
  );
};

export default Layout;
