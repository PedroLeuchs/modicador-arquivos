'use client'

import { useState, useEffect } from 'react';
import { Upload, Download, Moon, Sun, FileText, Edit3, FolderOpen } from 'lucide-react';
import JSZip from 'jszip';

interface FileData {
  name: string;
  content: string;
  username: string;
  newUsername: string;
  server: string;
  newServer: string;
  newFileName: string;
  hasUsernameChange: boolean;
  hasServerChange: boolean;
  hasFileNameChange: boolean;
}

export default function Home() {
  const [files, setFiles] = useState<FileData[]>([]);
  const [globalUsername, setGlobalUsername] = useState('');
  const [globalServer, setGlobalServer] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [usernameRange, setUsernameRange] = useState({ prefix: 'ghjw', start: 1, end: 22 });
  const [useUsernameRange, setUseUsernameRange] = useState(false);
  const [useFileRename, setUseFileRename] = useState(false);
  const [fileRenamePattern, setFileRenamePattern] = useState('ghjw{number}.n');
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem('darkMode');
    if (savedTheme) {
      setIsDarkMode(JSON.parse(savedTheme));
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const parseFileContent = (content: string) => {
    const lines = content.split('\n');
    let username = '';
    let server = '';
    
    let inAutoLoginBlock = false;
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      if (trimmedLine === '[AutoLogin]') {
        inAutoLoginBlock = true;
        continue;
      }
      
      if (trimmedLine.startsWith('[') && trimmedLine.endsWith(']') && trimmedLine !== '[AutoLogin]') {
        inAutoLoginBlock = false;
        continue;
      }
      
      if (inAutoLoginBlock) {
        if (trimmedLine.startsWith('Username')) {
          const value = trimmedLine.split('=')[1]?.trim() || '';
          // Remove aspas simples se existirem
          username = value.replace(/^'|'$/g, '');
        }
        if (trimmedLine.startsWith('Server')) {
          const value = trimmedLine.split('=')[1]?.trim() || '';
          // Remove aspas simples se existirem
          server = value.replace(/^'|'$/g, '');
        }
      }
    }
    
    return { username, server };
  };

  const generateNewFileName = (originalName: string, index: number) => {
    if (!useFileRename) return originalName;
    
    const extension = originalName.split('.').pop() || 'n';
    const number = String(index + 1).padStart(2, '0');
    
    return fileRenamePattern
      .replace('{number}', number)
      .replace('{index}', String(index))
      .replace('{original}', originalName.replace(`.${extension}`, ''))
      + (fileRenamePattern.includes('.') ? '' : `.${extension}`);
  };

  const handleFileUpload = (uploadedFiles: FileList | File[]) => {
    const fileArray = Array.from(uploadedFiles);
    
    Promise.all(
      fileArray.map((file, index) => {
        return new Promise<FileData>((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const content = e.target?.result as string;
            const { username, server } = parseFileContent(content);
            const newFileName = generateNewFileName(file.name, index);
            
            resolve({
              name: file.name,
              content,
              username,
              newUsername: username,
              server,
              newServer: server,
              newFileName,
              hasUsernameChange: false,
              hasServerChange: false,
              hasFileNameChange: newFileName !== file.name
            });
          };
          reader.readAsText(file);
        });
      })
    ).then((newFiles) => {
      setFiles(newFiles);
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const droppedFiles = Array.from(e.dataTransfer.files).filter(file => 
      file.name.endsWith('.n')
    );
    
    if (droppedFiles.length > 0) {
      handleFileUpload(droppedFiles);
    }
  };

  const updateUsername = (index: number, newUsername: string) => {
    setFiles(prev => prev.map((file, i) => 
      i === index 
        ? { 
            ...file, 
            newUsername, 
            hasUsernameChange: newUsername !== file.username 
          }
        : file
    ));
  };

  const updateServer = (index: number, newServer: string) => {
    setFiles(prev => prev.map((file, i) => 
      i === index 
        ? { 
            ...file, 
            newServer, 
            hasServerChange: newServer !== file.server 
          }
        : file
    ));
  };

  const updateFileName = (index: number, newFileName: string) => {
    setFiles(prev => prev.map((file, i) => 
      i === index 
        ? { 
            ...file, 
            newFileName, 
            hasFileNameChange: newFileName !== file.name 
          }
        : file
    ));
  };

  const applyGlobalUsername = () => {
    if (!globalUsername.trim()) return;
    
    setFiles(prev => prev.map(file => ({
      ...file,
      newUsername: globalUsername,
      hasUsernameChange: globalUsername !== file.username
    })));
  };

  const applyGlobalServer = () => {
    if (!globalServer.trim()) return;
    
    setFiles(prev => prev.map(file => ({
      ...file,
      newServer: globalServer,
      hasServerChange: globalServer !== file.server
    })));
  };

  const applyUsernameRange = () => {
    if (!useUsernameRange) return;
    
    setFiles(prev => prev.map((file, index) => {
      const number = usernameRange.start + index;
      if (number > usernameRange.end) return file;
      
      const paddedNumber = String(number).padStart(2, '0');
      const newUsername = `${usernameRange.prefix}${paddedNumber}`;
      
      return {
        ...file,
        newUsername,
        hasUsernameChange: newUsername !== file.username
      };
    }));
  };

  const applyFileRenamePattern = () => {
    setFiles(prev => prev.map((file, index) => {
      const newFileName = generateNewFileName(file.name, index);
      return {
        ...file,
        newFileName,
        hasFileNameChange: newFileName !== file.name
      };
    }));
  };

  const generateModifiedContent = (file: FileData) => {
    const lines = file.content.split('\n');
    let inAutoLoginBlock = false;
    
    return lines.map(line => {
      const trimmedLine = line.trim();
      
      if (trimmedLine === '[AutoLogin]') {
        inAutoLoginBlock = true;
        return line;
      }
      
      if (trimmedLine.startsWith('[') && trimmedLine.endsWith(']') && trimmedLine !== '[AutoLogin]') {
        inAutoLoginBlock = false;
        return line;
      }
      
      if (inAutoLoginBlock) {
        if (trimmedLine.startsWith('Username') && file.newUsername !== file.username) {
          const indentation = line.match(/^\s*/)?.[0] || '';
          // Mantém as aspas simples se o valor original tinha
          const hasQuotes = trimmedLine.includes("'");
          const newValue = hasQuotes ? `'${file.newUsername}'` : file.newUsername;
          return `${indentation}Username = ${newValue}`;
        }
        if (trimmedLine.startsWith('Server') && file.newServer !== file.server) {
          const indentation = line.match(/^\s*/)?.[0] || '';
          // Para Server, não usa aspas (é numérico)
          return `${indentation}Server = ${file.newServer}`;
        }
      }
      
      return line;
    }).join('\n');
  };

  const downloadFile = (file: FileData) => {
    const modifiedContent = generateModifiedContent(file);
    const blob = new Blob([modifiedContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.newFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadAllFiles = async () => {
    const zip = new JSZip();
    
    files.forEach((file) => {
      const content = generateModifiedContent(file);
      const fileName = file.newFileName || file.name;
      zip.file(fileName, content);
    });

    try {
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'arquivos-modificados.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Erro ao criar ZIP:', error);
    }
  };

  return (
    <div className={`min-h-screen transition-all duration-300 ${
      isDarkMode 
        ? 'bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white' 
        : 'bg-gradient-to-br from-blue-50 via-white to-indigo-50 text-gray-900'
    }`}>
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className={`text-4xl font-bold mb-2 ${
              isDarkMode ? 'text-white' : 'text-gray-800'
            }`}>
              Modificador de Arquivos .n
            </h1>
            <p className={`text-lg ${
              isDarkMode ? 'text-gray-300' : 'text-gray-600'
            }`}>
              Modifique usernames, servers e renomeie seus arquivos de configuração
            </p>
          </div>
          
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={`p-3 rounded-full transition-all duration-300 ${
              isDarkMode 
                ? 'bg-gray-700 hover:bg-gray-600 text-yellow-400' 
                : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
            }`}
          >
            {isDarkMode ? <Sun size={24} /> : <Moon size={24} />}
          </button>
        </div>

        {/* Upload Area */}
        <div className="mb-8">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-all duration-300 ${
              isDragOver
                ? isDarkMode
                  ? 'border-blue-400 bg-blue-900/20'
                  : 'border-blue-400 bg-blue-50'
                : isDarkMode
                  ? 'border-gray-600 hover:border-gray-500'
                  : 'border-gray-300 hover:border-gray-400'
            } ${isDarkMode ? 'bg-gray-800/50' : 'bg-white/50'}`}
          >
            <FolderOpen size={48} className={`mx-auto mb-4 ${
              isDarkMode ? 'text-gray-400' : 'text-gray-500'
            }`} />
            <p className={`text-lg mb-4 ${
              isDarkMode ? 'text-gray-300' : 'text-gray-700'
            }`}>
              Arraste e solte os 22 arquivos .n aqui ou clique para selecionar
            </p>
            <input
              type="file"
              multiple
              accept=".n"
              onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
              className="hidden"
              id="file-upload"
            />
            <label
              htmlFor="file-upload"
              className={`inline-flex items-center px-6 py-3 rounded-lg cursor-pointer transition-all duration-300 ${
                isDarkMode
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-blue-500 hover:bg-blue-600 text-white'
              }`}
            >
              <Upload size={20} className="mr-2" />
              Selecionar Arquivos
            </label>
          </div>
        </div>

        {files.length > 0 && (
          <>
            {/* Global Controls */}
            <div className={`rounded-lg p-6 mb-8 ${
              isDarkMode ? 'bg-gray-800/50' : 'bg-white/70'
            } backdrop-blur-sm shadow-lg`}>
              <h2 className={`text-2xl font-semibold mb-6 ${
                isDarkMode ? 'text-white' : 'text-gray-800'
              }`}>
                Controles Globais
              </h2>
              
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Username Range */}
                <div className={`p-4 rounded-lg ${
                  isDarkMode ? 'bg-gray-700/50' : 'bg-gray-50'
                }`}>
                  <div className="flex items-center mb-3">
                    <input
                      type="checkbox"
                      id="useUsernameRange"
                      checked={useUsernameRange}
                      onChange={(e) => setUseUsernameRange(e.target.checked)}
                      className="mr-2"
                    />
                    <label htmlFor="useUsernameRange" className={`font-medium ${
                      isDarkMode ? 'text-gray-200' : 'text-gray-700'
                    }`}>
                      Usar Intervalo de Usernames
                    </label>
                  </div>
                  
                  {useUsernameRange && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder="Prefixo (ex: ghjw)"
                        value={usernameRange.prefix}
                        onChange={(e) => setUsernameRange(prev => ({ ...prev, prefix: e.target.value }))}
                        className={`w-full px-3 py-2 rounded border ${
                          isDarkMode 
                            ? 'bg-gray-600 border-gray-500 text-white placeholder-gray-400' 
                            : 'bg-white border-gray-300 text-gray-900'
                        }`}
                      />
                      <div className="flex gap-2">
                        <input
                          type="number"
                          placeholder="Início"
                          value={usernameRange.start}
                          onChange={(e) => setUsernameRange(prev => ({ ...prev, start: parseInt(e.target.value) || 1 }))}
                          className={`flex-1 px-3 py-2 rounded border ${
                            isDarkMode 
                              ? 'bg-gray-600 border-gray-500 text-white' 
                              : 'bg-white border-gray-300 text-gray-900'
                          }`}
                        />
                        <input
                          type="number"
                          placeholder="Fim"
                          value={usernameRange.end}
                          onChange={(e) => setUsernameRange(prev => ({ ...prev, end: parseInt(e.target.value) || 22 }))}
                          className={`flex-1 px-3 py-2 rounded border ${
                            isDarkMode 
                              ? 'bg-gray-600 border-gray-500 text-white' 
                              : 'bg-white border-gray-300 text-gray-900'
                          }`}
                        />
                      </div>
                      <button
                        onClick={applyUsernameRange}
                        className={`w-full px-4 py-2 rounded transition-colors ${
                          isDarkMode
                            ? 'bg-green-600 hover:bg-green-700 text-white'
                            : 'bg-green-500 hover:bg-green-600 text-white'
                        }`}
                      >
                        Aplicar Intervalo
                      </button>
                    </div>
                  )}
                </div>

                {/* Global Username */}
                <div className={`p-4 rounded-lg ${
                  isDarkMode ? 'bg-gray-700/50' : 'bg-gray-50'
                }`}>
                  <label className={`block font-medium mb-2 ${
                    isDarkMode ? 'text-gray-200' : 'text-gray-700'
                  }`}>
                    Username Global
                  </label>
                  <input
                    type="text"
                    value={globalUsername}
                    onChange={(e) => setGlobalUsername(e.target.value)}
                    placeholder="Digite o username"
                    className={`w-full px-3 py-2 rounded border mb-2 ${
                      isDarkMode 
                        ? 'bg-gray-600 border-gray-500 text-white placeholder-gray-400' 
                        : 'bg-white border-gray-300 text-gray-900'
                    }`}
                  />
                  <button
                    onClick={applyGlobalUsername}
                    className={`w-full px-4 py-2 rounded transition-colors ${
                      isDarkMode
                        ? 'bg-blue-600 hover:bg-blue-700 text-white'
                        : 'bg-blue-500 hover:bg-blue-600 text-white'
                    }`}
                  >
                    Aplicar
                  </button>
                </div>

                {/* Global Server */}
                <div className={`p-4 rounded-lg ${
                  isDarkMode ? 'bg-gray-700/50' : 'bg-gray-50'
                }`}>
                  <label className={`block font-medium mb-2 ${
                    isDarkMode ? 'text-gray-200' : 'text-gray-700'
                  }`}>
                    Server Global
                  </label>
                  <input
                    type="text"
                    value={globalServer}
                    onChange={(e) => setGlobalServer(e.target.value)}
                    placeholder="Digite o server"
                    className={`w-full px-3 py-2 rounded border mb-2 ${
                      isDarkMode 
                        ? 'bg-gray-600 border-gray-500 text-white placeholder-gray-400' 
                        : 'bg-white border-gray-300 text-gray-900'
                    }`}
                  />
                  <button
                    onClick={applyGlobalServer}
                    className={`w-full px-4 py-2 rounded transition-colors ${
                      isDarkMode
                        ? 'bg-purple-600 hover:bg-purple-700 text-white'
                        : 'bg-purple-500 hover:bg-purple-600 text-white'
                    }`}
                  >
                    Aplicar
                  </button>
                </div>
              </div>

              {/* File Rename Section */}
              <div className={`mt-6 p-4 rounded-lg ${
                isDarkMode ? 'bg-gray-700/50' : 'bg-gray-50'
              }`}>
                <div className="flex items-center mb-3">
                  <input
                    type="checkbox"
                    id="useFileRename"
                    checked={useFileRename}
                    onChange={(e) => setUseFileRename(e.target.checked)}
                    className="mr-2"
                  />
                  <label htmlFor="useFileRename" className={`font-medium ${
                    isDarkMode ? 'text-gray-200' : 'text-gray-700'
                  }`}>
                    Renomear Arquivos
                  </label>
                </div>
                
                {useFileRename && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Padrão (ex: ghjw{number}.n)"
                      value={fileRenamePattern}
                      onChange={(e) => setFileRenamePattern(e.target.value)}
                      className={`flex-1 px-3 py-2 rounded border ${
                        isDarkMode 
                          ? 'bg-gray-600 border-gray-500 text-white placeholder-gray-400' 
                          : 'bg-white border-gray-300 text-gray-900'
                      }`}
                    />
                    <button
                      onClick={applyFileRenamePattern}
                      className={`px-4 py-2 rounded transition-colors ${
                        isDarkMode
                          ? 'bg-orange-600 hover:bg-orange-700 text-white'
                          : 'bg-orange-500 hover:bg-orange-600 text-white'
                      }`}
                    >
                      Aplicar Padrão
                    </button>
                  </div>
                )}
                
                {useFileRename && (
                  <p className={`text-sm mt-2 ${
                    isDarkMode ? 'text-gray-400' : 'text-gray-600'
                  }`}>
                    Use {'{number}'} para numeração sequencial (01, 02, ...), {'{index}'} para índice (0, 1, ...), {'{original}'} para nome original
                  </p>
                )}
              </div>

              {/* Download All Button */}
              <div className="mt-6 text-center">
                <button
                  onClick={downloadAllFiles}
                  className={`inline-flex items-center px-8 py-3 rounded-lg font-semibold transition-all duration-300 ${
                    isDarkMode
                      ? 'bg-green-600 hover:bg-green-700 text-white'
                      : 'bg-green-500 hover:bg-green-600 text-white'
                  }`}
                >
                  <Download size={20} className="mr-2" />
                  Baixar Pasta ZIP ({files.length})
                </button>
              </div>
            </div>

            {/* Files List */}
            <div className={`rounded-lg p-6 ${
              isDarkMode ? 'bg-gray-800/50' : 'bg-white/70'
            } backdrop-blur-sm shadow-lg`}>
              <h2 className={`text-2xl font-semibold mb-6 ${
                isDarkMode ? 'text-white' : 'text-gray-800'
              }`}>
                Lista de Arquivos ({files.length})
              </h2>
              
              <div className="space-y-4">
                {files.map((file, index) => (
                  <div key={index} className={`p-4 rounded-lg border ${
                    isDarkMode 
                      ? 'bg-gray-700/30 border-gray-600' 
                      : 'bg-white/50 border-gray-200'
                  }`}>
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-center">
                      {/* File Name */}
                      <div>
                        <div className="flex items-center mb-2">
                          <FileText size={16} className={`mr-2 ${
                            isDarkMode ? 'text-gray-400' : 'text-gray-500'
                          }`} />
                          <span className={`font-medium ${
                            isDarkMode ? 'text-gray-200' : 'text-gray-700'
                          }`}>
                            {file.name}
                          </span>
                        </div>
                        
                        {useFileRename && (
                          <div>
                            <label className={`text-xs ${
                              isDarkMode ? 'text-gray-400' : 'text-gray-600'
                            }`}>
                              Novo nome:
                            </label>
                            <input
                              type="text"
                              value={file.newFileName}
                              onChange={(e) => updateFileName(index, e.target.value)}
                              className={`w-full px-2 py-1 text-sm rounded border mt-1 ${
                                isDarkMode 
                                  ? 'bg-gray-600 border-gray-500 text-white' 
                                  : 'bg-white border-gray-300 text-gray-900'
                              } ${file.hasFileNameChange ? 'ring-2 ring-orange-400' : ''}`}
                            />
                          </div>
                        )}
                      </div>

                      {/* Current Username */}
                      <div>
                        <label className={`text-xs ${
                          isDarkMode ? 'text-gray-400' : 'text-gray-600'
                        }`}>
                          Username Atual:
                        </label>
                        <div className={`text-sm font-mono p-2 rounded ${
                          isDarkMode ? 'bg-gray-600' : 'bg-gray-100'
                        }`}>
                          {file.username || 'N/A'}
                        </div>
                      </div>

                      {/* New Username */}
                      <div>
                        <label className={`text-xs ${
                          isDarkMode ? 'text-gray-400' : 'text-gray-600'
                        }`}>
                          Novo Username:
                        </label>
                        <input
                          type="text"
                          value={file.newUsername}
                          onChange={(e) => updateUsername(index, e.target.value)}
                          className={`w-full px-2 py-1 text-sm rounded border ${
                            isDarkMode 
                              ? 'bg-gray-600 border-gray-500 text-white' 
                              : 'bg-white border-gray-300 text-gray-900'
                          } ${file.hasUsernameChange ? 'ring-2 ring-blue-400' : ''}`}
                        />
                      </div>

                      {/* Current Server */}
                      <div>
                        <label className={`text-xs ${
                          isDarkMode ? 'text-gray-400' : 'text-gray-600'
                        }`}>
                          Server Atual:
                        </label>
                        <div className={`text-sm font-mono p-2 rounded ${
                          isDarkMode ? 'bg-gray-600' : 'bg-gray-100'
                        }`}>
                          {file.server || 'N/A'}
                        </div>
                      </div>

                      {/* New Server */}
                      <div>
                        <label className={`text-xs ${
                          isDarkMode ? 'text-gray-400' : 'text-gray-600'
                        }`}>
                          Novo Server:
                        </label>
                        <input
                          type="text"
                          value={file.newServer}
                          onChange={(e) => updateServer(index, e.target.value)}
                          className={`w-full px-2 py-1 text-sm rounded border ${
                            isDarkMode 
                              ? 'bg-gray-600 border-gray-500 text-white' 
                              : 'bg-white border-gray-300 text-gray-900'
                          } ${file.hasServerChange ? 'ring-2 ring-purple-400' : ''}`}
                        />
                      </div>
                    </div>

                    {/* Changes Indicators */}
                    <div className="flex gap-2 mt-3">
                      {file.hasUsernameChange && (
                        <span className="px-2 py-1 text-xs rounded bg-blue-500 text-white">
                          Username alterado
                        </span>
                      )}
                      {file.hasServerChange && (
                        <span className="px-2 py-1 text-xs rounded bg-purple-500 text-white">
                          Server alterado
                        </span>
                      )}
                      {file.hasFileNameChange && (
                        <span className="px-2 py-1 text-xs rounded bg-orange-500 text-white">
                          Nome alterado
                        </span>
                      )}
                    </div>

                    {/* Individual Download */}
                    <div className="mt-3 text-right">
                      <button
                        onClick={() => downloadFile(file)}
                        className={`inline-flex items-center px-3 py-1 text-sm rounded transition-colors ${
                          isDarkMode
                            ? 'bg-gray-600 hover:bg-gray-500 text-white'
                            : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                        }`}
                      >
                        <Download size={14} className="mr-1" />
                        Baixar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
