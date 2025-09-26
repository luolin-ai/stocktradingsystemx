'use client';

import {
  Box,
  Flex,
  Text,
  VStack,
  HStack,
  Card,
  CardBody,
  CardHeader,
  Heading,
  useColorModeValue,
  Button,
  Icon,
  SimpleGrid,
  Input,
  InputGroup,
  InputLeftElement,
  Badge,
  Avatar,
  IconButton,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Select,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  useToast,
} from '@chakra-ui/react';
import { useState } from 'react';
import { 
  MdPeople, 
  MdSearch, 
  MdAdd, 
  MdEdit, 
  MdDelete, 
  MdMoreVert,
  MdEmail,
  MdPhone,
  MdLocationOn,
} from 'react-icons/md';
import { useTranslation } from 'react-i18next';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user' | 'moderator';
  status: 'active' | 'inactive' | 'pending';
  avatar: string;
  lastLogin: Date;
  createdAt: Date;
  department: string;
  phone?: string;
  location?: string;
}

export default function UserManagementPage() {
  const { t } = useTranslation('innox');
  const [users, setUsers] = useState<User[]>([
    {
      id: '1',
      name: '张三',
      email: 'zhangsan@example.com',
      role: 'admin',
      status: 'active',
      avatar: '张',
      lastLogin: new Date('2024-01-15'),
      createdAt: new Date('2024-01-01'),
      department: '技术部',
      phone: '13800138000',
      location: '北京',
    },
    {
      id: '2',
      name: '李四',
      email: 'lisi@example.com',
      role: 'user',
      status: 'active',
      avatar: '李',
      lastLogin: new Date('2024-01-14'),
      createdAt: new Date('2024-01-02'),
      department: '市场部',
      phone: '13800138001',
      location: '上海',
    },
    {
      id: '3',
      name: '王五',
      email: 'wangwu@example.com',
      role: 'moderator',
      status: 'inactive',
      avatar: '王',
      lastLogin: new Date('2024-01-10'),
      createdAt: new Date('2024-01-03'),
      department: '运营部',
      phone: '13800138002',
      location: '广州',
    },
  ]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [editingUser, setEditingUser] = useState<User | null>(null);
  
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();

  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         user.department.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = !selectedRole || user.role === selectedRole;
    const matchesStatus = !selectedStatus || user.status === selectedStatus;
    
    return matchesSearch && matchesRole && matchesStatus;
  });

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'red';
      case 'moderator': return 'orange';
      case 'user': return 'blue';
      default: return 'gray';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'green';
      case 'inactive': return 'red';
      case 'pending': return 'yellow';
      default: return 'gray';
    }
  };

  const getRoleLabel = (role: string) => {
    return t(`userManagement.roles.${role}`);
  };

  const getStatusLabel = (status: string) => {
    return t(`userManagement.status.${status}`);
  };

  const handleEditUser = (user: User) => {
    setEditingUser(user);
    onOpen();
  };

  const handleDeleteUser = (userId: string) => {
    setUsers(prev => prev.filter(user => user.id !== userId));
    toast({
      title: t('userManagement.actions.deleteUser'),
      status: 'success',
      duration: 3000,
      isClosable: true,
    });
  };

  const handleSaveUser = (updatedUser: User) => {
    setUsers(prev => prev.map(user => 
      user.id === updatedUser.id ? updatedUser : user
    ));
    setEditingUser(null);
    onClose();
    toast({
      title: t('userManagement.modal.addUser.title'),
      status: 'success',
      duration: 3000,
      isClosable: true,
    });
  };

  return (
    <Box p="20px">
      <Flex direction="column" gap="20px">
        {/* 标题 */}
        <Box>
          <Heading size="lg" color={textColor} mb="8px">
            {t('userManagement.title')}
          </Heading>
          <Text color="gray.500">
            {t('userManagement.subtitle')}
          </Text>
        </Box>

        {/* 统计卡片 */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing="20px">
          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <VStack align="start" spacing="8px">
                <HStack>
                  <Icon as={MdPeople} color="blue.500" boxSize="24px" />
                  <Text fontSize="sm" color="gray.500">{t('userManagement.statistics.totalUsers')}</Text>
                </HStack>
                <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                  {users.length}
                </Text>
              </VStack>
            </CardBody>
          </Card>

          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <VStack align="start" spacing="8px">
                <HStack>
                  <Icon as={MdPeople} color="green.500" boxSize="24px" />
                  <Text fontSize="sm" color="gray.500">{t('userManagement.statistics.activeUsers')}</Text>
                </HStack>
                <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                  {users.filter(u => u.status === 'active').length}
                </Text>
              </VStack>
            </CardBody>
          </Card>

          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <VStack align="start" spacing="8px">
                <HStack>
                  <Icon as={MdPeople} color="red.500" boxSize="24px" />
                  <Text fontSize="sm" color="gray.500">{t('userManagement.statistics.admins')}</Text>
                </HStack>
                <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                  {users.filter(u => u.role === 'admin').length}
                </Text>
              </VStack>
            </CardBody>
          </Card>

          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <VStack align="start" spacing="8px">
                <HStack>
                  <Icon as={MdPeople} color="orange.500" boxSize="24px" />
                  <Text fontSize="sm" color="gray.500">{t('userManagement.statistics.moderators')}</Text>
                </HStack>
                <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                  {users.filter(u => u.role === 'moderator').length}
                </Text>
              </VStack>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* 搜索和筛选 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardBody>
            <HStack spacing="20px" wrap="wrap">
              <InputGroup maxW="300px">
                <InputLeftElement>
                  <Icon as={MdSearch} color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder={t('userManagement.search.placeholder')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </InputGroup>

              <Select
                placeholder={t('userManagement.search.selectRole')}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                maxW="200px"
              >
                <option value="admin">{t('userManagement.roles.admin')}</option>
                <option value="moderator">{t('userManagement.roles.moderator')}</option>
                <option value="user">{t('userManagement.roles.user')}</option>
              </Select>

              <Select
                placeholder={t('userManagement.search.selectRole')}
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                maxW="200px"
              >
                <option value="active">{t('userManagement.status.active')}</option>
                <option value="inactive">{t('userManagement.status.inactive')}</option>
              </Select>

              <Button leftIcon={<MdAdd />} colorScheme="brand">
                {t('userManagement.search.addUser')}
              </Button>
            </HStack>
          </CardBody>
        </Card>

        {/* 用户列表 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              {t('userManagement.userList.title')} ({filteredUsers.length})
            </Heading>
          </CardHeader>
          <CardBody>
            <TableContainer>
              <Table variant="simple">
                <Thead>
                  <Tr>
                    <Th>{t('userManagement.userList.columns.user')}</Th>
                    <Th>{t('userManagement.userList.columns.role')}</Th>
                    <Th>{t('userManagement.userList.columns.status')}</Th>
                    <Th>部门</Th>
                    <Th>{t('userManagement.userList.columns.lastLogin')}</Th>
                    <Th>{t('userManagement.userList.columns.actions')}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredUsers.map((user) => (
                    <Tr key={user.id}>
                      <Td>
                        <HStack spacing="12px">
                          <Avatar size="sm" name={user.avatar} />
                          <VStack align="start" spacing="4px">
                            <Text fontWeight="medium" color={textColor}>
                              {user.name}
                            </Text>
                            <Text fontSize="sm" color="gray.500">
                              {user.email}
                            </Text>
                          </VStack>
                        </HStack>
                      </Td>
                      <Td>
                        <Badge colorScheme={getRoleColor(user.role)} size="sm">
                          {getRoleLabel(user.role)}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge colorScheme={getStatusColor(user.status)} size="sm">
                          {getStatusLabel(user.status)}
                        </Badge>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color={textColor}>
                          {user.department}
                        </Text>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.500">
                          {user.lastLogin.toLocaleDateString()}
                        </Text>
                      </Td>
                      <Td>
                        <HStack spacing="8px">
                          <IconButton
                            size="sm"
                            variant="ghost"
                            icon={<MdEdit />}
                            onClick={() => handleEditUser(user)}
                            aria-label={t('userManagement.actions.editUser')}
                          />
                          <IconButton
                            size="sm"
                            variant="ghost"
                            icon={<MdDelete />}
                            onClick={() => handleDeleteUser(user.id)}
                            aria-label={t('userManagement.actions.deleteUser')}
                            colorScheme="red"
                          />
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          </CardBody>
        </Card>
      </Flex>

      {/* 编辑用户模态框 */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{t('userManagement.modal.addUser.title')}</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {editingUser && (
              <VStack spacing="20px">
                <HStack spacing="20px" w="100%">
                  <FormControl>
                    <FormLabel>{t('userManagement.modal.addUser.username')}</FormLabel>
                    <Input value={editingUser.name} />
                  </FormControl>
                  <FormControl>
                    <FormLabel>{t('userManagement.modal.addUser.email')}</FormLabel>
                    <Input value={editingUser.email} />
                  </FormControl>
                </HStack>

                <HStack spacing="20px" w="100%">
                  <FormControl>
                    <FormLabel>{t('userManagement.modal.addUser.role')}</FormLabel>
                    <Select value={editingUser.role}>
                      <option value="admin">{t('userManagement.roles.admin')}</option>
                      <option value="moderator">{t('userManagement.roles.moderator')}</option>
                      <option value="user">{t('userManagement.roles.user')}</option>
                    </Select>
                  </FormControl>
                  <FormControl>
                    <FormLabel>状态</FormLabel>
                    <Select value={editingUser.status}>
                      <option value="active">{t('userManagement.status.active')}</option>
                      <option value="inactive">{t('userManagement.status.inactive')}</option>
                    </Select>
                  </FormControl>
                </HStack>

                <HStack spacing="20px" w="100%">
                  <FormControl>
                    <FormLabel>部门</FormLabel>
                    <Input value={editingUser.department} />
                  </FormControl>
                  <FormControl>
                    <FormLabel>电话</FormLabel>
                    <Input value={editingUser.phone || ''} />
                  </FormControl>
                </HStack>

                <FormControl>
                  <FormLabel>位置</FormLabel>
                  <Input value={editingUser.location || ''} />
                </FormControl>

                <HStack spacing="12px" w="100%" justify="flex-end">
                  <Button onClick={onClose}>{t('userManagement.modal.addUser.cancel')}</Button>
                  <Button colorScheme="brand" onClick={() => handleSaveUser(editingUser)}>
                    {t('userManagement.modal.addUser.add')}
                  </Button>
                </HStack>
              </VStack>
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
} 